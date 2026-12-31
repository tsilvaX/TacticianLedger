import { test } from "node:test";
import assert from "node:assert/strict";
import { placementShape, formReport, duoReport } from "./form.js";
const all = [1, 2, 4, 8, 7, 8, 5].map((placement, i) => ({
  placement,
  mid: String(i),
  queue: i === 1 ? 1090 : 1100,
}));

test("placement groups preserve order, tied counts and all eight slots", () => {
  assert.deepEqual(placementShape(all).counts, [1, 1, 0, 1, 1, 0, 1, 2]);
  assert.equal(placementShape([]).avg, null);
  assert.equal(placementShape(all).top, 3);
});
test("compare full consecutive windows after filtering queues and require complete LP", () => {
  const p = {
    games: all.filter((g) => g.queue === 1100).slice(0, 3),
    lp: new Map([
      ["0", 23],
      ["2", 12],
      ["3", -51],
    ]),
  };
  const report = formReport(p, all, 1100, 3);
  assert.equal(report.streak, 2);
  assert.equal(report.recent.avg, 13 / 3);
  assert.equal(report.previous.avg, 20 / 3);
  assert.equal(report.previous.top, 0);
  assert.equal(report.lp, -16);
  p.lp.delete("3");
  assert.equal(formReport(p, all, 1100, 3).lp, null);
  assert.equal(formReport(p, all.slice(0, -1), 1100, 3).previous, null);
  assert.equal(formReport(p, all, 1100, "today").previous, null);
  assert.equal(formReport(p, all, 1100, 0).previous, null);
  assert.equal(formReport({ games: [all[1]] }, all, 1090, 1).lp, null);
});
test("duo splits and lead streak are computed in shared chronological order", () => {
  const matches = [
    [4, 1],
    [7, 8],
    [5, 4],
    [2, 1],
  ].map(([a, b]) => ({ a: { placement: a }, b: { placement: b } }));
  const r = duoReport(matches);
  assert.equal(r.both, 2);
  assert.equal(r.neither, 1);
  assert.equal(r.left.wins, 0);
  assert.equal(r.right.wins, 2);
  assert.equal(r.left.avg, 4.5);
  assert.equal(r.leader, -1);
  assert.equal(r.streak, 2);
  assert.equal(duoReport([]).streak, 0);
});
