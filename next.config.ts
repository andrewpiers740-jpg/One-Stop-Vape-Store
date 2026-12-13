import type {NextConfig} from 'next';
import redirectData from './src/data/redirects.json';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // ~970 static pages are generated in parallel; on a busy machine a few exceed the default 60s and the build used to fail on the third retry.
  staticPageGenerationTimeout: 240,
  // Canonical URLs, sitemap and internal links all end in "/"; serve them that way (no redirect loops).
  trailingSlash: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    // Every image is pre-optimised WebP in /public/images (see scripts/images-*.mjs), so the runtime optimiser is not
    // needed — this also avoids Vercel's per-plan source-image quota with a 2,500-product catalogue.
    unoptimized: true,
  },
  transpilePackages: ['motion'],
  // inlineCss is OFF: inlining the ~74 KB (raw) stylesheet put a copy into every page's HTML AND its page data (about 150 KB x 965 pages per deployment).
  // The stylesheet is now one shared, cacheable file.
  // Keyword-based URLs: old URLs 301-redirect to the new ones (src/data/redirects.json, built from scripts/build-url-map.mjs);
  // top-level static pages keep their internal route and are served at the new URL through a rewrite.
  async redirects() {
    return redirectData.redirects;
  },
  async rewrites() {
    // /.well-known/search is the agent search endpoint (Markdown results); .well-known paths are exempt from the trailing-slash redirect.
    return { beforeFiles: [...redirectData.rewrites, { source: "/.well-known/search", destination: "/api/agent-search" }, { source: "/.well-known/:name(oauth-protected-resource|oauth-authorization-server|openid-configuration|ucp)", destination: "/api/well-known/:name" }], afterFiles: [], fallback: [] };
  },
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
