// scripts/indexnow-stream.mjs — "streaming" IndexNow: pings ONLY the URLs that changed, one request per URL,
// instead of re-sending the whole sitemap in a batch.
//   node scripts/indexnow-stream.mjs <url> [<url> ...]          explicit URLs
//   node scripts/indexnow-stream.mjs --diff [base] [head]        URLs changed between two git revisions (default HEAD~1 HEAD)
// Changed blog posts / products are detected from src/data/blog-posts.json and products.json; any other
// change (config, redirects, styles) just re-pings the home page + shop.
import { execSync } from "node:child_process";
import fs from "node:fs";

const host = "www.onestopvapestore.com";
const key = "6d7c406455fb4b66bc9010d5246997b3";
const args = process.argv.slice(2);
let urls = [];

const show = (rev, file) => { try { return JSON.parse(execSync(`git show ${rev}:${file}`, { encoding: "utf8", maxBuffer: 1 << 28 })); } catch { return null; } };
const index = (arr, k) => new Map((arr || []).map((x) => [x[k], JSON.stringify(x)]));

if (args[0] === "--diff") {
  const base = args[1] || "HEAD~1", head = args[2] || "HEAD";
  const files = execSync(`git diff --name-only ${base} ${head}`, { encoding: "utf8" }).split("\n").filter(Boolean);
  const set = new Set();
  const changed = (file, k, toUrl) => {
    if (!files.includes(file)) return;
    const a = index(show(base, file), k), b = index(show(head, file), k);
    for (const [slug, json] of b) if (a.get(slug) !== json) set.add(toUrl(slug));
  };
  changed("src/data/blog-posts.json", "slug", (s) => `/blog/${s}/`);
  const cats = JSON.parse(fs.readFileSync("src/data/url-map.json", "utf8"));
  if (files.includes("src/data/products.json")) {
    const prods = JSON.parse(fs.readFileSync("src/data/products.json", "utf8"));
    const a = index(show(base, "src/data/products.json"), "slug");
    for (const p of prods) if (a.get(p.slug) !== JSON.stringify(p)) set.add(`/shop/${(cats.categories && cats.categories[p.category]) || p.category}/${p.slug}/`);
  }
  if (!set.size && files.some((f) => /^(app|src|lib|content|public)\//.test(f))) { set.add("/"); set.add("/shop/"); }
  urls = [...set].map((p) => `https://${host}${p}`);
} else urls = args;

if (!urls.length) { console.log("indexnow-stream: nothing changed, nothing to ping"); process.exit(0); }
console.log(`indexnow-stream: pinging ${urls.length} URL(s) one by one`);
let ok = 0;
for (const u of urls.slice(0, 200)) {
  const r = await fetch(`https://api.indexnow.org/indexnow?url=${encodeURIComponent(u)}&key=${key}&keyLocation=${encodeURIComponent(`https://${host}/${key}.txt`)}`);
  console.log(r.status, u);
  if (r.status === 200 || r.status === 202) ok++;
  await new Promise((r) => setTimeout(r, 150));
}
console.log(`indexnow-stream: ${ok}/${Math.min(urls.length, 200)} accepted`);
