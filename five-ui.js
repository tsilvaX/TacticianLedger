import { championId, board } from "./titles.js";
import { catalog } from "./catalog.js";
import { readJSON, remember } from "./storage.js";
import {
  answersFor,
  dailyDate,
  dailyRounds,
  dailyStats,
  makeRounds,
  recentDays,
  recordDay,
  score,
  shareFive,
  utcDay,
} from "./five.js";

export function fiveUI({
  icon,
  esc,
  avatar,
  name,
  portrait,
  gear,
  chip,
  compName,
  modal,
  dialog,
  snapshotRequest,
  selection,
}) {
  const storage = "ledger.dailyFive19";
  const load = () =>
    readJSON(
      storage,
      {},
      (v) => !!v && typeof v === "object" && !Array.isArray(v),
    );
  let records = load();
  let daily, run;
  function label() {
    const today = records[utcDay()];
    const n = today?.answers?.length;
    const progress = n === 5 ? today.score : n;
    return (
      icon("dices") +
      (Number.isInteger(progress) && progress >= 0 && progress <= 5
        ? (n === 5 ? "Daily " : "Resume ") + progress + "/5"
        : "Daily Five")
    );
  }
  function updateBadge() {
    records = load();
    const launch = document.querySelector("#playFive");
    if (launch) launch.innerHTML = label();
  }
  function start(rounds, mode, date, scope) {
    const answers = date ? answersFor(rounds, records[date]) : [];
    run = { rounds, mode, date, scope, answers, index: answers.length };
    if (date) daily = run;
    render();
  }
  async function open(date) {
    records = load();
    const day = dailyDate(date);
    const loading =
      '<div class="five-loading" role="status">Loading the daily boards…</div>';
    modal(icon("dices") + "Daily Five", loading);
    const waiting = dialog.querySelector(".five-loading");
    const snapshot = await snapshotRequest;
    if (!waiting.isConnected || !dialog.open) return;
    const rounds = dailyRounds(snapshot, day);
    start(rounds.length === 5 ? rounds : [], "daily", day);
  }
  function practice(mode) {
    const { players, scope } = selection();
    start(makeRounds(players, mode), mode, null, scope);
  }

  function boardStrip(side) {
    const units = [...side.game.units].sort(
      (a, b) => b.items - a.items || b.tier - a.tier,
    );
    return (
      '<div class="five-units">' +
      units
        .map((u) => {
          const id = championId(u.character_id);
          const c = catalog.champions[id];
          return (
            '<span class="five-unit">' +
            (portrait(id, u.tier) ||
              '<span class="unknown">' + esc(u.tier) + "★</span>") +
            "<span>" +
            esc(c?.name ?? u.character_id) +
            "</span>" +
            (u.itemNames?.length
              ? gear(u)
              : u.items
                ? '<span class="missing-kit">' + esc(u.items) + " items</span>"
                : "") +
            "</span>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function evidence(round, show) {
    return round.sides
      .map((side, i) => {
        const { game, player } = side;
        const meta = [
          game.level ? "Lv " + esc(game.level) : "",
          game.gold_left != null ? esc(game.gold_left) + "g left" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const badge = round.choices
          ? ""
          : '<b class="five-letter">' + "AB"[i] + "</b>";
        const title = show
          ? avatar(player) + name(player) + chip(game.placement)
          : round.choices
            ? "Final board"
            : "Board " + "AB"[i];
        return (
          '<div class="five-board"><div class="five-row">' +
          badge +
          "<strong>" +
          title +
          "</strong><span>" +
          meta +
          "</span></div>" +
          boardStrip(side) +
          "</div>"
        );
      })
      .join("");
  }
  function meter() {
    const { rounds, answers, index } = run;
    return (
      '<div class="five-meter" aria-hidden="true">' +
      rounds
        .map(
          (r, i) =>
            '<span class="' +
            (answers[i] == null
              ? i === index
                ? "now"
                : ""
              : answers[i] === r.answer
                ? "hit"
                : "miss") +
            '"></span>',
        )
        .join("") +
      "</div>"
    );
  }
  function choices(round, answer) {
    const labels = round.choices?.map(
      (p) => avatar(p) + "<span>" + name(p) + "</span>",
    ) ?? ["Board A", "Board B"];
    return (
      '<div class="five-picks ' +
      (round.choices ? "five-names" : "") +
      '" style="--choices:' +
      labels.length +
      '">' +
      labels
        .map((v, i) => {
          const state =
            answer == null
              ? ""
              : i === round.answer
                ? "hit"
                : i === answer
                  ? "miss"
                  : "other";
          return (
            '<button data-pick="' +
            i +
            '" class="' +
            state +
            '" ' +
            (answer == null ? "" : "disabled") +
            "><kbd>" +
            (state === "hit"
              ? icon("check")
              : state === "miss"
                ? icon("x")
                : i + 1) +
            "</kbd>" +
            v +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function status(ok) {
    return (
      '<span class="five-result ' +
      (ok ? "hit" : "miss") +
      '">' +
      icon(ok ? "check" : "x") +
      (ok ? "Correct" : "Missed") +
      "</span>"
    );
  }
  function question() {
    const { rounds, answers, index } = run;
    const round = rounds[index],
      answer = answers[index],
      show = answer != null;
    const prompt = round.choices
      ? "Who played this board?"
      : "Which board placed higher?";
    const info = round.choices ? "Pick the player" : "Same lobby";
    const side = round.sides[round.choices ? 0 : round.answer];
    const finish =
      name(side.player) +
      " · #" +
      side.game.placement +
      " · " +
      esc(compName(board(side.game)));
    return (
      '<div class="five-row five-meta"><span>Round ' +
      (index + 1) +
      " of " +
      rounds.length +
      " · " +
      info +
      "</span><strong>" +
      icon("trophy") +
      score(rounds, answers) +
      " correct</strong></div>" +
      meter() +
      '<h3 tabindex="-1">' +
      prompt +
      "</h3>" +
      evidence(round, show) +
      choices(round, answer) +
      '<div class="five-row five-reveal" role="status">' +
      (show
        ? "<div>" +
          status(answer === round.answer) +
          "<span>" +
          finish +
          '</span></div><button class="dark" data-next>' +
          (index + 1 === rounds.length ? "Results" : "Next") +
          icon("arrow-right") +
          "</button>"
        : "<span>Tap your pick or press 1–" +
          (round.choices?.length ?? 2) +
          ".</span>") +
      "</div>"
    );
  }
  function archive() {
    const weekdays = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      timeZone: "UTC",
    });
    return (
      '<div class="five-week" role="group" aria-label="Last seven daily challenges">' +
      recentDays()
        .map((day) => {
          const rec = records[day];
          const done = rec?.answers?.length === 5;
          const label =
            day === utcDay() ? "Today" : weekdays.format(new Date(day));
          const description = done
            ? esc(rec.score) + "/5"
            : rec?.answers?.length
              ? "Resume"
              : "Play";
          return `<button data-five-date="${day}" title="${day}" aria-pressed="${day === run.date}" class="${done ? "played" : ""}"><span>${esc(label)}</span>${description}</button>`;
        })
        .join("") +
      "</div>"
    );
  }
  function summary() {
    const { rounds, answers, date } = run;
    const points = score(rounds, answers),
      stats = dailyStats(records, utcDay());
    return (
      '<div class="five-total"><b>' +
      points +
      "<span> / " +
      rounds.length +
      '</span></b><div><strong tabindex="-1">' +
      (points === rounds.length
        ? "Perfect read"
        : points === 0
          ? "VOD review time"
          : points >= 3
            ? "Good reads"
            : "Close calls") +
      "</strong>" +
      (date
        ? "<span>" +
          icon("flame") +
          stats.streak +
          " day streak · Best " +
          stats.best +
          "/5</span>"
        : "<span>Practice complete</span>") +
      "</div>" +
      (date
        ? '<button class="dark" data-share-five>' +
          icon("copy") +
          "Copy result</button>"
        : '<button class="dark" data-practice="' +
          run.mode +
          '">' +
          icon("shuffle") +
          "Play again</button>") +
      "</div>" +
      meter() +
      (date ? archive() : "") +
      '<div class="five-rounds">' +
      rounds
        .map((r, i) => {
          const winner = r.sides[r.choices ? 0 : r.answer],
            guess = answers[i];
          const pick = r.choices
            ? name(r.choices[guess])
            : "Board " + "AB"[guess];
          return (
            "<details><summary><span>" +
            (i + 1) +
            "</span>" +
            status(guess === r.answer) +
            "<strong>" +
            avatar(winner.player) +
            name(winner.player) +
            chip(winner.game.placement) +
            "</strong><span>" +
            (r.choices ? "Player" : "Duel") +
            "</span>" +
            icon("chevron-down") +
            "</summary>" +
            '<div class="five-review">Your pick · ' +
            pick +
            " &nbsp; / &nbsp; " +
            esc(new Date(winner.game.time).toLocaleDateString()) +
            "</div>" +
            evidence(r, true) +
            "</details>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function actions() {
    return (
      '<div class="five-actions">' +
      (run.date
        ? run.date !== utcDay()
          ? '<button data-five-date="' +
            utcDay() +
            '">' +
            icon("arrow-left") +
            "Today</button>"
          : "<span>Practice on your selected games</span>"
        : "<button data-daily>" + icon("arrow-left") + "Daily Five</button>") +
      '<button data-practice="player">' +
      icon("users") +
      'Guess who</button><button data-practice="duel">' +
      icon("swords") +
      "Board duels</button></div>"
    );
  }
  function render() {
    const { rounds, date, index, answers } = run;
    const finished = index === rounds.length;
    const title = date
      ? "Daily Five"
      : run.mode === "player"
        ? "Guess who"
        : "Board duels";
    const note = date
      ? date + " · Squad archive · Resets at 00:00 UTC"
      : "Practice · " + esc(run.scope ?? "");
    const missing = date
      ? "Daily boards unavailable. Reload to retry, or play a practice round."
      : run.mode === "duel"
        ? "No shared lobbies with two complete boards. Try a wider game range."
        : "Choose a range with at least two players with recorded boards.";
    const body = !rounds.length
      ? "<p>" + missing + "</p>"
      : finished
        ? summary()
        : question();
    modal(
      icon("dices") + title,
      '<div class="five"><div class="five-note">' +
        note +
        "</div>" +
        body +
        actions() +
        "</div>",
    );
    const root = dialog.querySelector(".five");
    for (const btn of root.querySelectorAll("[data-pick]"))
      btn.onclick = () => {
        if (answers.length !== index) return;
        if (date) {
          const current = load();
          const saved = answersFor(rounds, current[date]);
          if (saved.length > index) {
            records = current;
            run.answers = saved;
            run.index = saved.length;
            return render();
          }
          records = current;
        }
        answers.push(Number(btn.dataset.pick));
        if (date) {
          records = recordDay(records, date, rounds, answers);
          remember(storage, JSON.stringify(records));
          updateBadge();
        }
        render();
      };
    for (const day of root.querySelectorAll("[data-five-date]"))
      day.onclick = () => open(day.dataset.fiveDate);
    const next = root.querySelector("[data-next]");
    if (next)
      next.onclick = () => {
        run.index++;
        render();
      };
    const share = root.querySelector("[data-share-five]");
    if (share)
      share.onclick = async () => {
        const text = shareFive(date, rounds, answers, location.origin);
        try {
          await navigator.clipboard.writeText(text);
          share.innerHTML = icon("check") + "Copied";
          setTimeout(() => {
            share.innerHTML = icon("copy") + "Copy result";
          }, 1600);
        } catch {
          prompt("Copy result", text);
        }
      };
    for (const btn of root.querySelectorAll("[data-practice]"))
      btn.onclick = () => practice(btn.dataset.practice);
    const back = root.querySelector("[data-daily]");
    if (back)
      back.onclick = () => {
        run = daily;
        render();
      };
    if (
      next &&
      next.getBoundingClientRect().bottom >
        dialog.getBoundingClientRect().bottom
    )
      next.scrollIntoView({ block: "nearest" });
    (next ?? root.querySelector('[tabindex="-1"]'))?.focus({
      preventScroll: true,
    });
  }
  dialog.addEventListener("keydown", (e) => {
    if (!dialog.querySelector(".five") || e.altKey || e.ctrlKey || e.metaKey)
      return;
    if (e.repeat && e.key === "Enter") e.preventDefault();
    if (!e.repeat && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      dialog
        .querySelector('[data-pick="' + (Number(e.key) - 1) + '"]:enabled')
        ?.click();
    }
  });
  return { open, label, updateBadge };
}
