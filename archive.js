import { get, put } from "@vercel/blob";
import { mergeGames, archivePages, squad } from "./stats.js";
import { chessPage } from "./public-games.js";
import seed from "./snapshot.json" with { type: "json" };

// A separate private object per configured player. No client-supplied state or
// imports ever reach this store. A failed refresh can still read the archive.
export function combine(saved, fresh) {
  const games = mergeGames(saved.games, fresh.games);
  const ranked = games.filter((g) => g.queue === 1100);
  const oldIndex = ranked.findIndex((g) => g.mid === saved.ratingMid);
  const index = ranked.findIndex((g) => g.mid === fresh.ratingMid);
  const useNew =
    fresh.rating &&
    ((index !== -1 && (oldIndex === -1 || index <= oldIndex)) || !saved.rating);
  const rating = useNew ? fresh.rating : saved.rating;
  const ratingMid = useNew ? fresh.ratingMid : saved.ratingMid;
  // Keep observations tied to the corresponding ranked game, including
  // promotions. Never distribute an LP change across unobserved games.
  const after = { ...saved.after, ...fresh.after };
  if (rating && ratingMid) after[ratingMid] = rating;
  return {
    games,
    rating,
    ratingMid,
    after,
    archiveTotal: Math.max(saved.archiveTotal ?? 0, fresh.archiveTotal ?? 0),
  };
}

async function read(path) {
  const file = await get(path, { access: "private", useCache: false });
  if (!file) return {};
  return {
    saved: await new Response(file.stream).json(),
    etag: file.blob.etag,
  };
}
export async function sharedHistory(id, live) {
  const slot = squad.indexOf(id);
  if (slot < 0 || !process.env.BLOB_READ_WRITE_TOKEN) return live;
  const path = `set19/na/${slot}.json`;
  const baseline = {
    games: seed.players[id],
    rating: seed.ratings[id],
    ratingMid: seed.ratingMids?.[id],
    archiveTotal: seed.archives[id],
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    let fallback = live;
    try {
      const { saved, etag } = await read(path);
      const prior = saved ? combine(baseline, saved) : baseline;
      if (live.error)
        return prior.games.length
          ? { ...prior, partial: true, stored: !!saved }
          : live;
      const pages = archivePages(live.archive, prior.archiveTotal);
      const older = [];
      // Backfill from the old end of the gap. Each successful page advances
      // the count even when a later request fails or needs another invocation.
      let covered = pages.length ? prior.archiveTotal : live.archive?.total;
      for (const page of pages.reverse().slice(0, 6)) {
        try {
          const batch = await chessPage(id, page);
          if (batch.archive.total !== live.archive.total) break;
          older.push(batch.games);
          covered =
            page === 2
              ? live.archive.total
              : live.archive.total - (page - 1) * live.archive.size;
        } catch {
          break;
        }
      }
      const state = combine(prior, {
        ...live,
        games: mergeGames(...older, live.games),
        archiveTotal: covered,
      });
      fallback = { ...live, ...state };
      const content = JSON.stringify(state);
      if (!saved || content !== JSON.stringify(saved)) {
        await put(path, content, {
          access: "private",
          addRandomSuffix: false,
          contentType: "application/json",
          ...(etag ? { ifMatch: etag, allowOverwrite: true } : {}),
        });
      }
      return { ...live, ...state, stored: true };
    } catch (err) {
      if (
        !attempt &&
        /precondition|already exists/i.test(err.name + " " + err.message)
      )
        continue;
      console.warn("Shared history unavailable", err.name);
      return { ...fallback, stored: false };
    }
  }
}
