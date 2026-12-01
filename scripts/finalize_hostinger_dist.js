#!/usr/bin/env node
/**
 * Prepares the clean Hostinger `dist/` directory after `vite build`:
 *  - Copies lightweight JSON datasets (excluding raw 27 MB curriculum.json)
 *  - Copies Udemy imagery, brand icons, PWA icons, and medical-instruments images
 *  - Copies PHP/MySQL `api/` (excluding local config.php)
 *  - Copies `.htaccess`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `_offline.html`, `404.html`
 *  - Copies generated static SEO HTML pages (`course/` and `ebooks/`) if present
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

function copyFileSafe(srcRel, destRel = srcRel) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(DIST, destRel);
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDirSafe(srcRel, destRel = srcRel, ignoreNames = new Set()) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(DIST, destRel);
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (ignoreNames.has(entry.name)) continue;
    const s = path.join(srcRel, entry.name);
    const d = path.join(destRel, entry.name);
    if (entry.isDirectory()) {
      copyDirSafe(s, d, ignoreNames);
    } else {
      copyFileSafe(s, d);
    }
  }
}

// 1. Lightweight datasets (skip 27 MB curriculum.json and 3.5 MB topic-image-matches.json)
const dataFiles = [
  "catalog.json",
  "ebooks-featured.json",
  "canonical-lessons-index.json",
  "clinical-tools.json",
  "country-study-hubs.json",
  "dictionary.json",
  "ebooks.json",
  "global-nursing.json",
  "medical-images.json",
  "medical-instruments.json",
  "mock-exams.json",
  "nclex-rn-course.json",
  "nclex-rn-exams.json",
  "references.json",
  "topic-visuals-manifest.json",
  "topic-quizzes.json",
  "unmeb-essay-papers.json",
  "ebook-originals.json",
  "wikiversity-plates.json",
  "wikiversity-question-index.json"
];
for (const f of dataFiles) {
  copyFileSafe(path.join("assets", "data", f));
}
copyDirSafe(path.join("assets", "data", "courses"));
copyDirSafe(path.join("assets", "data", "books"));

// 1b. Original publisher PDFs for the 79 imported textbooks (~420 MB).
// These ship with the build. server.js serves them either from dist/ or from
// the repo's own assets/ via the /assets mount, so copying them here covers
// both layouts. Set SKIP_EBOOK_PDFS=1 for a fast local build that does not need
// them -- never in CI, or the books 404 on the live site.
if (process.env.SKIP_EBOOK_PDFS !== "1") {
  copyDirSafe(path.join("assets", "ebooks"), path.join("assets", "ebooks"), new Set(["_work.pdf"]));
}

// Web fonts are NOT copied here: Vite fingerprints them out of
// src/styles/fonts.css into dist/assets/app/ and rewrites the preload hrefs in
// index.html to match. Copying assets/fonts/ as well would ship a second,
// unreferenced 228 KB set.

// 2. Clean stale dist/assets/images then copy current WebP/SVG assets
fs.rmSync(path.join(DIST, "assets", "images"), { recursive: true, force: true });
copyDirSafe(path.join("assets", "images", "brand"));
copyDirSafe(path.join("assets", "images", "book-covers"));
copyDirSafe(path.join("assets", "images", "book-figures"));
copyDirSafe(path.join("assets", "images", "medical-illustrations"));
// Imported Blausen/Wikiversity plates (~59 MB). Without this the atlas
// silently falls back to the curated set, because the manifest fetch 404s.
copyDirSafe(path.join("assets", "images", "wikiversity"));
copyDirSafe(path.join("assets", "images", "udemy"));
copyDirSafe(path.join("assets", "images", "pwa"));
copyDirSafe(path.join("assets", "images", "medical-instruments"));
for (const entry of fs.readdirSync(path.join(ROOT, "assets", "images"))) {
  if (entry.startsWith("nursing-uganda-") && /\.(png|webp|svg|jpg)$/i.test(entry)) {
    copyFileSafe(path.join("assets", "images", entry));
  }
}

// Inject unhashed LCP & catalog preloads directly into dist/index.html
const distHtmlPath = path.join(DIST, "index.html");
if (fs.existsSync(distHtmlPath)) {
  const html = fs.readFileSync(distHtmlPath, "utf8");
  const preloads = [
    '<link rel="preload" as="image" href="/assets/images/udemy/hero-banner.webp" fetchpriority="high" />',
    '<link rel="preload" as="fetch" href="/assets/data/catalog.json" crossorigin="anonymous" />'
  ].join("\n    ");
  if (!html.includes("/assets/images/udemy/hero-banner.webp")) {
    fs.writeFileSync(distHtmlPath, html.replace("</head>", `    ${preloads}\n  </head>`), "utf8");
  }
}

// 3. Node.js Hostinger API (clean stale PHP/SQL artifacts so only express-api.js & email-templates.js ship)
fs.rmSync(path.join(DIST, "api"), { recursive: true, force: true });
copyDirSafe(
  "api",
  "api",
  new Set([
    "config.php",
    "config.example.php",
    "auth.php",
    "db.php",
    "ebooks.php",
    "enrollments.php",
    "paypal-capture.php",
    "progress.php",
    "qa.php",
    "schema.sql"
  ])
);

// 4. Root hosting, agent-readiness & SEO files
for (const rootFile of [".htaccess", "manifest.webmanifest", "robots.txt", "llms.txt", "sitemap.xml", "service-worker.js", "_offline.html", "404.html"]) {
  copyFileSafe(rootFile);
}
copyDirSafe(".well-known");

// 4b. Generate sitemap-countries.xml (780+ URLs per country: UK, USA, Canada, Australia)
try {
  const lessonsPath = path.join(ROOT, "assets", "data", "canonical-lessons-index.json");
  if (fs.existsSync(lessonsPath)) {
    const lessons = JSON.parse(fs.readFileSync(lessonsPath, "utf8")) || [];
    const today = new Date().toISOString().slice(0, 10);
    const hubs = [
      "/nursing-uk",
      "/nursing-usa",
      "/nursing-canada",
      "/nursing-australia",
      "/global-nursing/kenya-nck",
      "/global-nursing/uganda-unmc-uhpab",
      "/global-nursing/tanzania-tnmc",
      "/global-nursing/gulf-dha-doh-scfhs"
    ];
    const urls = [
      `  <url>\n    <loc>https://nursinguganda.com/nclex-rn</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.95</priority>\n  </url>`,
      `  <url>\n    <loc>https://nursinguganda.com/nclex-rn/exams</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.90</priority>\n  </url>`
    ];
    for (const h of hubs) {
      urls.push(`  <url>\n    <loc>https://nursinguganda.com${h}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.95</priority>\n  </url>`);
      for (const t of lessons) {
        if (t?.slug) {
          urls.push(`  <url>\n    <loc>https://nursinguganda.com${h}/topics/${t.slug}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.75</priority>\n  </url>`);
        }
      }
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
    fs.writeFileSync(path.join(DIST, "sitemap-countries.xml"), xml, "utf8");
    console.log(`Generated dist/sitemap-countries.xml with ${urls.length} URLs.`);
  }
} catch (err) {
  console.warn("Could not generate sitemap-countries.xml:", err.message);
}

// 5. Static SEO landing folders for crawlers
copyDirSafe("course");
copyDirSafe("ebooks");
copyDirSafe("global-nursing");

console.log("Finalized Hostinger dist/ package successfully.");
