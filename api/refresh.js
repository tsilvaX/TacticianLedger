import { sync } from "./sync.js";
import { squad } from "../stats.js";
export default async function refresh(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (
    req.method !== "GET" ||
    !process.env.CRON_SECRET ||
    req.headers.authorization !== "Bearer " + process.env.CRON_SECRET
  )
    return res.status(401).end();
  const results = await Promise.allSettled(
    squad.map((id) => sync(new URLSearchParams({ id, region: "americas" }))),
  );
  const saved = results.filter((r) => r.value?.stored && r.value.source).length;
  res.status(saved === squad.length ? 200 : 503).json({ saved });
}
