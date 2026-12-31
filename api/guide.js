import { loadAcademy, loadUnit } from "../guide-source.js";
import { catalog } from "../catalog.js";

// Collapse simultaneous requests. Limit upstream work to actual Set 19 champions.
const pending = new Map();
export async function guideResponse(search) {
  const unit = search.get("unit");
  if (
    [...search.keys()].some((k) => k !== "unit") ||
    search.getAll("unit").length > 1 ||
    (unit !== null && !Object.hasOwn(catalog.champions, unit))
  )
    return { status: 400 };
  const key = unit ?? "catalog";
  if (!pending.has(key)) {
    pending.set(
      key,
      (unit ? loadUnit(unit) : loadAcademy()).finally(() =>
        pending.delete(key),
      ),
    );
  }
  try {
    return { status: 200, body: await pending.get(key) };
  } catch (e) {
    console.warn("Guide refresh", key, e.message);
    return { status: 503 };
  }
}
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  const { status, body } = await guideResponse(
    new URL(req.url, "https://localhost").searchParams,
  );
  if (status !== 200) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(status).end();
  }
  res.setHeader("Cache-Control", "public, max-age=60");
  res.setHeader(
    "Vercel-CDN-Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=300",
  );
  return res.status(200).json(body);
}
