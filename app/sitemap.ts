import type { MetadataRoute } from "next";
import { execSync } from "node:child_process";
import products from "@/src/data/products.json";
import { SITE, CATEGORIES } from "@/src/config/site";
import { allCollections, brands, hrefOf, brandHref, pagePath, pageCount as listingPages } from "@/lib/collections";
import { ALL_POSTS, CATEGORIES as BLOG_CATEGORIES, pageCount } from "@/src/lib/blog";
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

  // indexable collection, brand and pagination pages
  const listing = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({ url: `${baseUrl}${path}`, lastModified: dataDate, changeFrequency: "weekly" as const, priority });
  const collectionPages: MetadataRoute.Sitemap = [
    listing("/brands/", 0.6),
    ...allCollections.filter((c) => c.kind !== "all" || listingPages(c.products.length) > 1).flatMap((c) =>
      Array.from({ length: listingPages(c.products.length) }, (_, i) => i + 1)
        .filter((n) => !(c.kind === "all" && n === 1))
        .map((n) => listing(pagePath(hrefOf(c), n), n === 1 ? 0.6 : 0.4)),
    ),
    ...brands.flatMap((b) => Array.from({ length: listingPages(b.count) }, (_, i) => i + 1).map((n) => listing(pagePath(brandHref(b.slug), n), n === 1 ? 0.6 : 0.4))),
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
  const blogIndexes: MetadataRoute.Sitemap = [
    ...Array.from({ length: pageCount() - 1 }, (_, i) => `${baseUrl}/blog/page/${i + 2}/`),
    ...BLOG_CATEGORIES.map((c) => `${baseUrl}/blog/category/${c.slug}/`),
  ].map((url) => ({ url, lastModified: dataDate, changeFrequency: "weekly" as const, priority: 0.4 }));

  return [...pages, ...categoryPages, ...collectionPages, ...productPages, ...blogPosts, ...blogIndexes];
}
