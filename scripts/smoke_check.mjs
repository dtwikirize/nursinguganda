import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { COUNTRY_CURRICULA, COUNTRY_META, SLUG_TO_COUNTRY_KEY } from "../src/data/countryCurricula.js";
import { COUNTRY_HERO_IMAGES, canonicalCountrySlug } from "../src/data/countryThemes.js";
import { UNMEB_PASS_ITEM, getAllAccessCartItem, getBundleSavingPercent, getProgrammeBundleItem } from "../src/utils/offers.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function assetExists(webPath) {
  const rel = String(webPath || "").replace(/^\/+/, "");
  return fs.existsSync(path.join(ROOT, rel)) || fs.existsSync(path.join(ROOT, "public", rel));
}

// 1. Country hubs metadata, curricula, hero images, and exam packs
const countryMetas = Object.values(COUNTRY_META);
assert.equal(countryMetas.length, 8, "Expected 8 country hubs in COUNTRY_META");

for (const meta of countryMetas) {
  assert.ok(meta.route.startsWith("/nursing-"), `Invalid route for ${meta.key}: ${meta.route}`);
  assert.equal(SLUG_TO_COUNTRY_KEY[canonicalCountrySlug(meta.slug)], meta.key, `Slug mapping mismatch for ${meta.slug}`);
  assert.ok(COUNTRY_CURRICULA[meta.slug], `Missing curriculum for ${meta.slug}`);
  assert.ok(COUNTRY_CURRICULA[meta.slug].premiumOffer, `Missing premiumOffer for ${meta.slug}`);

  const heroImg = COUNTRY_HERO_IMAGES[meta.slug];
  assert.ok(heroImg && assetExists(heroImg), `Missing hero image for ${meta.slug}: ${heroImg}`);

  if (meta.key !== "uganda") {
    const examPath = path.join(ROOT, "assets", "data", "country-exams", `${meta.key}.json`);
    assert.ok(fs.existsSync(examPath), `Missing country exam JSON: ${examPath}`);
    const examJson = JSON.parse(fs.readFileSync(examPath, "utf8"));
    assert.ok(Array.isArray(examJson.papers) && examJson.papers.length > 0, `Empty papers in ${meta.key}.json`);
  }
}

// 2. Offers & bundle pricing helpers
const mockCourses = [
  { slug: "c1", programmeId: "cert-nursing", isFree: false, priceUsd: 2.49, lessonCount: 10 },
  { slug: "c2", programmeId: "cert-nursing", isFree: false, priceUsd: 2.49, lessonCount: 12 },
  { slug: "c3", programmeId: "cert-nursing", isFree: true, priceUsd: 0, lessonCount: 5 }
];
const allAccess = getAllAccessCartItem(mockCourses);
assert.equal(allAccess.slug, "all-access-pass");
assert.ok(allAccess.courseSlugs.includes("unmeb-mock-pass"));
assert.ok(allAccess.courseSlugs.includes("c1"));
assert.ok(UNMEB_PASS_ITEM.priceUsd > 0);

const progBundle = getProgrammeBundleItem({ id: "cert-nursing", label: "Cert Nursing", bundlePriceUsd: 19.99 }, mockCourses);
assert.equal(progBundle.slug, "bundle-cert-nursing");
assert.equal(progBundle.separatelyUsd, 4.98);
assert.equal(getBundleSavingPercent(19.99, 4.98), 0);
assert.ok(getBundleSavingPercent(19.99, 40) > 0);

// 3. Curated medical images manifest & files
const medImagesPath = path.join(ROOT, "assets", "data", "medical-images.json");
const medImagesRaw = JSON.parse(fs.readFileSync(medImagesPath, "utf8"));
const medImages = Array.isArray(medImagesRaw) ? medImagesRaw : medImagesRaw.images || [];
assert.ok(medImages.length > 100, `Expected >100 curated medical images, found ${medImages.length}`);
const missingImages = medImages.filter((item) => item?.src && !assetExists(item.src));
assert.equal(missingImages.length, 0, `Missing curated medical image files: ${missingImages.map((x) => x.src).slice(0, 5).join(", ")}`);

// 4. Country study hubs & global nursing JSON
const hubsJson = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "data", "country-study-hubs.json"), "utf8"));
assert.ok(hubsJson?.hubs && Object.keys(hubsJson.hubs).length >= 8, "Expected >=8 hubs in country-study-hubs.json");

const globalJson = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "data", "global-nursing.json"), "utf8"));
assert.ok(Array.isArray(globalJson?.countries) && globalJson.countries.length >= 8, "Expected >=8 countries in global-nursing.json");

// 5. Sitemaps & pre-rendered crawler SEO coverage
const sitemapXml = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
assert.ok(sitemapXml.includes("https://nursinguganda.com/nclex-rn</loc>"), "Missing /nclex-rn in sitemap.xml");
assert.ok(sitemapXml.includes("https://nursinguganda.com/topics/"), "Missing /topics/ URLs in sitemap.xml");
assert.ok(sitemapXml.includes("https://nursinguganda.com/mock-exams/"), "Missing /mock-exams/ URLs in sitemap.xml");
assert.ok(sitemapXml.includes("https://nursinguganda.com/instruments/"), "Missing /instruments/ URLs in sitemap.xml");
assert.ok(sitemapXml.includes("https://nursinguganda.com/dictionary/"), "Missing /dictionary/ URLs in sitemap.xml");

const sitemapImagesXml = fs.readFileSync(path.join(ROOT, "sitemap-images.xml"), "utf8");
assert.ok(sitemapImagesXml.includes("<image:loc>"), "Missing <image:loc> tags in sitemap-images.xml");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "nclex-rn", "index.html")), "Missing pre-rendered seo/nclex-rn/index.html");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "privacy-policy", "index.html")), "Missing pre-rendered seo/privacy-policy/index.html");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "contact", "index.html")), "Missing pre-rendered seo/contact/index.html");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "topics", "pelvic-inflammatory-diseases-pid", "index.html")), "Missing pre-rendered topic SEO page");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "mock-exams", "uhpab-anatomy-i-2025-may", "index.html")), "Missing pre-rendered past paper SEO page");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "instruments", "aed-defibrillator-pads", "index.html")), "Missing pre-rendered instrument SEO page");
assert.ok(fs.existsSync(path.join(ROOT, "seo", "dictionary", "abdominal-distension", "index.html")), "Missing pre-rendered dictionary SEO page");

const robotsTxt = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
assert.ok(robotsTxt.includes("sitemap-images.xml"), "Missing sitemap-images.xml in robots.txt");

console.log(`SMOKE PASS: ${countryMetas.length} country hubs, ${medImages.length} curated plates, sitemaps, pre-rendered SEO & JSON manifests verified.`);
