import { loadTree } from "../tree-source.js";
let pending;
export async function treeResponse() {
  if (!pending) pending = loadTree().finally(() => (pending = null));
  return pending;
}
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  try {
    const data = await treeResponse();
    res.setHeader("Cache-Control", "public, max-age=300");
    res.setHeader(
      "Vercel-CDN-Cache-Control",
      "public, s-maxage=1800, stale-while-revalidate=600",
    );
    res.status(200).json(data);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).end();
  }
}
