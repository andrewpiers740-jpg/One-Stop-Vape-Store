import type { MetadataRoute } from "next";
import { execSync } from "node:child_process";
import products from "@/src/data/products.json";
import { SITE, CATEGORIES } from "@/src/config/site";
import { allCollections, brands, hrefOf, brandHref } from "@/lib/collections";
import { ALL_POSTS, CATEGORIES as BLOG_CATEGORIES } from "@/src/lib/blog";
import { catUrl, staticUrl } from "@/lib/urlmap";

// Stable lastmod: the date the source data last changed in git (fixed fallback if git history is unavailable at build).
// Using "now" for every URL makes every page look modified on each deploy, so Google learns to ignore lastmod.
const FALLBACK_LASTMOD = new Date("2026-12-16T00:00:00Z");
const gitDate = (...files: string[]): Date => {
  try {
    const out = execSync(`git log -1 --format=%cI -- ${files.join(" ")}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const d = new Date(out);
    return isNaN(d.getTime()) ? FALLBACK_LASTMOD : d;
  } catch { return FALLBACK_LASTMOD; }
};

export default function sitemap(): MetadataRoute.Sitemap {
  const dataDate = gitDate("src/data/products.json", "src/data/blog-posts.json", "src/config/site.js");
  const productDate = gitDate("src/data/products.json");
  const baseUrl = `https://${SITE.domain}`;

  const pages: MetadataRoute.Sitemap = [
    "",
    "/shop",
    "/about",
    "/contact",
    "/wholesale",
    "/faq",
    "/terms",
    "/privacy",
    "/california-privacy",
    "/pact-act",
    "/shipping",
    "/fda-disclaimer",
    "/refunds",
    "/help",
    "/blog",
  ].map((url) => ({
    url: `${baseUrl}${url === "" ? "" : staticUrl(url + "/").slice(0, -1)}/`,
    lastModified: dataDate,
    changeFrequency: "weekly" as const,
    priority: url === "" ? 1 : 0.7,
  }));

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((cat: any) => ({
    url: `${baseUrl}/shop/${catUrl(cat.slug)}/`,
    lastModified: dataDate,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  // Collection and brand pages, first page only. Page 2+ stays indexable and linked from page 1, but is left out here so Google
  // spends its crawl on products and guides (337 pagination URLs were queued ahead of them as "Discovered - currently not indexed").
  const listing = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({ url: `${baseUrl}${path}`, lastModified: dataDate, changeFrequency: "weekly" as const, priority });
  const collectionPages: MetadataRoute.Sitemap = [
    listing("/brands/", 0.6),
    ...allCollections.filter((c) => c.kind !== "all").map((c) => listing(hrefOf(c), 0.6)),
    ...brands.map((b) => listing(brandHref(b.slug), 0.6)),
  ];

  const productPages: MetadataRoute.Sitemap = products.map((prod: any) => ({
    url: `${baseUrl}/shop/${catUrl(prod.category)}/${prod.slug}/`,
    lastModified: productDate,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  const blogPosts: MetadataRoute.Sitemap = ALL_POSTS.map((p) => ({
    url: `${baseUrl}/blog/${p.slug}/`,
    lastModified: new Date(p.date),
    changeFrequency: "monthly" as const,
    priority: 0.6,
    images: p.images.map((i) => `${baseUrl}${i.src}`),
  }));
  const blogIndexes: MetadataRoute.Sitemap = BLOG_CATEGORIES.map((c) => `${baseUrl}/blog/category/${c.slug}/`).map((url) => ({ url, lastModified: dataDate, changeFrequency: "weekly" as const, priority: 0.4 }));

  return [...pages, ...categoryPages, ...collectionPages, ...productPages, ...blogPosts, ...blogIndexes];
}
