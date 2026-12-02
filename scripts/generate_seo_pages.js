#!/usr/bin/env node
/**
 * Generates clean, AdSense-safe canonical static SEO pages and sitemap.xml:
 *  - 95 Course Landing pages (/course/<slug>/index.html) with Course + Breadcrumb Schema
 *  - 8 Free Referenced eBook pages (/ebooks/<slug>/index.html) with Book + Breadcrumb Schema
 *  - Clean sitemap.xml (includes /quizzes, 116 canonical URLs, no thin/checkout/login pages)
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "assets", "data");
const SITE_URL = "https://nursinguganda.com";
const DEFAULT_IMG = `${SITE_URL}/assets/images/udemy/hero-banner.webp`;

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml({ title, description, canonicalUrl, imageUrl = DEFAULT_IMG, ogType = "article", jsonLd = null, bodyHtml,
  lang = "en-UG",
  geoRegion = "UG",
  geoPlace = "Kampala, Uganda",
  keywords = "nursing courses Uganda, UNMEB past papers, UHPAB revision Uganda, midwifery courses Uganda, Uganda Clinical Guidelines 2023",
  heroBg = "#1c1d1f",
  rail = "#a137f2",
  ink = "#4c1d95" }) {
  const schemaScript = jsonLd
    ? `\n  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : "";
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="keywords" content="${esc(keywords)}" />
  <meta name="geo.region" content="${esc(geoRegion)}" />
  <meta name="geo.placename" content="${esc(geoPlace)}" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Nursing Uganda" />
  <meta property="og:locale" content="${esc(lang.replace("-", "_"))}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="${esc(ogType)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:image" content="${esc(imageUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(imageUrl)}" />${schemaScript}
  <style>
    body{font-family:Inter,system-ui,sans-serif;margin:0;color:#1c1d1f;background:#fff;line-height:1.6}
    .wrap{max-width:920px;margin:0 auto;padding:32px 20px}
    .hero{background:${heroBg};color:#fff;padding:36px 20px;border-bottom:4px solid ${rail}}
    .hero .eyebrow{font-size:0.82rem;letter-spacing:.04em;text-transform:uppercase;opacity:.82}
    .hero p{max-width:60ch;opacity:.92}
    .btn{display:inline-block;background:#fff;color:${heroBg};padding:12px 20px;font-weight:700;text-decoration:none;border-radius:6px;margin-top:14px;margin-right:10px}
    .btn-alt{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.5)}
    .facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1px;background:#e2e8f0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin:22px 0 4px}
    .facts div{background:#fff;padding:12px 16px}
    .facts dt{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:#64748b;font-weight:700}
    .facts dd{margin:4px 0 0;font-weight:700;color:#0f172a;font-size:.92rem}
    .refs{background:#f7f9fa;border-left:4px solid ${rail};padding:16px 20px;margin-top:28px}
    .nav{display:flex;flex-wrap:wrap;gap:14px;padding:16px 0;border-top:1px solid #d1d7dc;margin-top:32px;font-size:0.9rem}
    .nav a{color:${ink};text-decoration:none;font-weight:600}
    h1{margin:0 0 10px;font-size:1.9rem} h2{margin-top:28px;padding-left:10px;border-left:4px solid ${rail}}
    ol,ul{max-width:70ch}
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

const HUB_FOOTER_LINKS = `
  <nav class="nav" aria-label="Nursing Uganda Hubs">
    <a href="/">Home</a>
    <a href="/courses">83 Nursing Courses</a>
    <a href="/topics">779 Nurse Topics</a>
    <a href="/mock-exams">109 UHPAB/UNMEB Past Papers (.pdf)</a>
    <a href="/quizzes">Free Mixed Topic Quizzes</a>
    <a href="/ebooks">Free eBooks (.pdf)</a>
    <a href="/dictionary">A-Z Medical Dictionary</a>
    <a href="/medical-images">Medical Images Dictionary</a>
    <a href="/instruments">Instrument Atlas</a>
    <a href="/clinical-tools">Dosage Calculator</a>
    <a href="/about">About</a>
    <a href="/contact">Contact</a>
    <a href="/terms">Terms</a>
  </nav>`;

function main() {
  const catalog = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "catalog.json"), "utf8"));
  const ebooks = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "ebooks.json"), "utf8")).ebooks || [];

  // Remove legacy duplicate courses/ static dump so /courses routes cleanly to SPA
  fs.rmSync(path.join(ROOT, "courses"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "course"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "ebooks"), { recursive: true, force: true });

  const urls = [
    { loc: `${SITE_URL}/`, priority: "1.0" },
    { loc: `${SITE_URL}/courses`, priority: "0.9" },
    { loc: `${SITE_URL}/topics`, priority: "0.9" },
    { loc: `${SITE_URL}/ebooks`, priority: "0.9" },
    { loc: `${SITE_URL}/mock-exams`, priority: "0.95" },
    { loc: `${SITE_URL}/quizzes`, priority: "0.85" },
    { loc: `${SITE_URL}/dictionary`, priority: "0.85" },
    { loc: `${SITE_URL}/medical-images`, priority: "0.9" },
    { loc: `${SITE_URL}/instruments`, priority: "0.85" },
    { loc: `${SITE_URL}/clinical-tools`, priority: "0.85" },
    { loc: `${SITE_URL}/templates`, priority: "0.85" },
    { loc: `${SITE_URL}/global-nursing`, priority: "0.9" },
    { loc: `${SITE_URL}/about`, priority: "0.5" },
    { loc: `${SITE_URL}/editorial-policy`, priority: "0.5" },
    { loc: `${SITE_URL}/privacy-policy`, priority: "0.4" },
    { loc: `${SITE_URL}/terms`, priority: "0.4" },
    { loc: `${SITE_URL}/contact`, priority: "0.5" }
  ];

  // Generate canonical Course Landing SEO pages (/course/<slug>/index.html)
  for (const c of catalog.courses) {
    const courseJsonPath = path.join(DATA_DIR, "courses", `${c.slug}.json`);
    if (!fs.existsSync(courseJsonPath)) continue;
    const courseData = JSON.parse(fs.readFileSync(courseJsonPath, "utf8"));
    const canonical = `${SITE_URL}/course/${c.slug}`;
    urls.push({ loc: canonical, priority: "0.8" });

    const syllabusHtml = (courseData.topicGroups || [])
      .map(
        (g) =>
          `<h3>${esc(g.title)}</h3><ul>${(g.topics || [])
            .map((t) => `<li>${esc(t.title)} (${t.readMinutes} min${t.isFreePreview ? " (Free Preview)" : ""})</li>`)
            .join("")}</ul>`
      )
      .join("");

    const refsHtml = (courseData.references || [])
      .map((r) => `<li>${esc(r.citation)}</li>`)
      .join("");

    const courseImage = c.thumbnail ? (c.thumbnail.startsWith("http") ? c.thumbnail : `${SITE_URL}${c.thumbnail.startsWith("/") ? "" : "/"}${c.thumbnail}`) : DEFAULT_IMG;

    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Courses", item: `${SITE_URL}/courses` },
            { "@type": "ListItem", position: 3, name: c.title, item: canonical }
          ]
        },
        {
          "@type": "Course",
          name: c.title,
          description: c.subtitle,
          provider: {
            "@type": "EducationalOrganization",
            name: "Nursing Uganda",
            sameAs: SITE_URL
          },
          educationalLevel: c.programmeLabel,
          inLanguage: "en-UG",
          url: canonical
        }
      ]
    };

    const html = buildHtml({
      title: `${c.title} | ${c.programmeLabel} | Nursing Uganda`,
      description: c.subtitle,
      canonicalUrl: canonical,
      imageUrl: courseImage,
      jsonLd,
      bodyHtml: `
        <header class="hero">
          <div class="wrap" style="padding:0">
            <div>${esc(c.programmeLabel)} · ${esc(c.category)}</div>
            <h1>${esc(c.title)}</h1>
            <p>${esc(c.subtitle)}</p>
            <p>Reviewed by ${esc(c.clinicalReviewer)} · ${c.lessonCount} Lessons</p>
            <a class="btn" href="/learn/${esc(c.slug)}">Open Course &amp; Free Previews</a>
          </div>
        </header>
        <main class="wrap">
          <h2>What You Will Learn</h2>
          <ul>${(c.learningOutcomes || []).map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
          <h2>Course Syllabus</h2>
          ${syllabusHtml}
          <section class="refs">
            <h3>Authoritative Medical References</h3>
            <ol>${refsHtml}</ol>
          </section>
          ${HUB_FOOTER_LINKS}
        </main>`
    });

    const outPath = path.join(ROOT, "course", c.slug, "index.html");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html);
  }

  // Original publisher PDFs, keyed by slug (absent for the in-house guides).
  const originalsPath = path.join(DATA_DIR, "ebook-originals.json");
  const originals = new Map(
    fs.existsSync(originalsPath)
      ? (JSON.parse(fs.readFileSync(originalsPath, "utf8")).books || []).map((b) => [b.slug, b])
      : []
  );
  const formatMb = (bytes) => {
    const mb = (Number(bytes) || 0) / 1048576;
    return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
  };

  // Generate canonical Free eBook SEO pages (/ebooks/<slug>/index.html)
  for (const eb of ebooks) {
    const canonical = `${SITE_URL}/ebooks/${eb.slug}`;
    urls.push({ loc: canonical, priority: "0.85" });

    const chaptersHtml = (eb.chapters || [])
      .map((ch) => `<h2>Chapter ${ch.chapterNumber}: ${esc(ch.title)}</h2><p>${esc(ch.excerpt)}</p>`)
      .join("");

    const refsHtml = (eb.references || [])
      .map((r) => `<li>${esc(r.citation)}</li>`)
      .join("");

    const ebImg = eb.coverImage ? `${SITE_URL}${eb.coverImage.startsWith("/") ? "" : "/"}${eb.coverImage}` : DEFAULT_IMG;
    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Free Study eBooks", item: `${SITE_URL}/ebooks` },
            { "@type": "ListItem", position: 3, name: eb.title, item: canonical }
          ]
        },
        {
          "@type": "Book",
          name: eb.title,
          description: eb.subtitle,
          bookFormat: "https://schema.org/EBook",
          inLanguage: "en-UG",
          publisher: { "@type": "Organization", name: "Nursing Uganda", sameAs: SITE_URL },
          url: canonical
        }
      ]
    };

    const html = buildHtml({
      title: `${eb.title} (Free PDF & Study Guide) | Nursing Uganda`,
      description: eb.subtitle,
      canonicalUrl: canonical,
      imageUrl: ebImg,
      ogType: "book",
      jsonLd,
      bodyHtml: `
        <header class="hero">
          <div class="wrap" style="padding:0">
            <div>Free Referenced Study eBook · ${esc(eb.category)}</div>
            <h1>${esc(eb.title)}</h1>
            <p>${esc(eb.subtitle)}</p>
            <a class="btn" href="/ebooks/${esc(eb.slug)}">Read Free eBook Online</a>
            ${originals.has(eb.slug)
              ? `<a class="btn btn-alt" href="${esc(originals.get(eb.slug).url)}" download>Download Original Textbook (.pdf) &middot; ${originals.get(eb.slug).pages} pp., ${formatMb(originals.get(eb.slug).bytes)}</a>`
              : ""}
          </div>
        </header>
        <main class="wrap">
          ${chaptersHtml}
          <section class="refs">
            <h3>Master Clinical &amp; Textbook References</h3>
            <ol>${refsHtml}</ol>
          </section>
          ${HUB_FOOTER_LINKS}
        </main>`
    });

    const outPath = path.join(ROOT, "ebooks", eb.slug, "index.html");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html);
  }

  // Generate Global Nursing Licensure SEO pages (/global-nursing/<slug>/index.html)
  // Per-country locale, search intent and palette. Mirrors src/data/countryThemes.js
  // so a static stub and its interactive hub read as the same page.
  const COUNTRY_IDENTITY = {
    "united-kingdom-nmc": { lang: "en-GB", geoRegion: "GB", geoPlace: "London, United Kingdom",
      keywords: "NMC CBT revision, NMC OSCE preparation, UK nurse registration for international nurses, NEWS2 escalation, IELTS 7.0 nursing",
      heroBg: "#0A1F44", rail: "#005EB8", ink: "#005EB8" },
    "united-states-nclex": { lang: "en-US", geoRegion: "US", geoPlace: "United States",
      keywords: "NCLEX-RN preparation, Next Gen NCLEX, CGFNS credential evaluation, US RN licensure for foreign nurses, EB-3 nurse visa",
      heroBg: "#991B1B", rail: "#0A2342", ink: "#991B1B" },
    "canada-nnas-nclex": { lang: "en-CA", geoRegion: "CA", geoPlace: "Canada",
      keywords: "NNAS application, NCLEX-RN Canada, REx-PN preparation, CNO registration, BCCNM registration, CELBAN nursing English",
      heroBg: "#14181D", rail: "#C8102E", ink: "#C8102E" },
    "australia-ahpra-nmba": { lang: "en-AU", geoRegion: "AU", geoPlace: "Australia",
      keywords: "Ahpra IQNM pathway, NMBA outcomes based assessment, Australia nursing OSCE Adelaide, NSQHS standards, ISBAR handover",
      heroBg: "#8A3B12", rail: "#FFB81C", ink: "#A14616" },
    "kenya-nck": { lang: "en-KE", geoRegion: "KE", geoPlace: "Nairobi, Kenya",
      keywords: "Nursing Council of Kenya licensure, KRCHN exam revision, NCK portal registration, KEML protocols, KEPI immunisation",
      heroBg: "#046A38", rail: "#BB0000", ink: "#046A38" },
    "uganda-unmc-uhpab": { lang: "en-UG", geoRegion: "UG", geoPlace: "Kampala, Uganda",
      keywords: "UHPAB past papers, UNMEB revision Uganda, UNMC registration, Uganda Clinical Guidelines 2023, nursing courses Uganda",
      heroBg: "#1A1208", rail: "#F2C200", ink: "#8A6A00" },
    "tanzania-tnmc": { lang: "en-TZ", geoRegion: "TZ", geoPlace: "Dodoma, Tanzania",
      keywords: "TNMC licensing examination, NACTVET equivalence nursing, Tanzania standard treatment guidelines, TNMC-OIS registration",
      heroBg: "#0C6291", rail: "#FDC500", ink: "#0C6291" },
    "gulf-dha-doh-scfhs": { lang: "en-AE", geoRegion: "AE", geoPlace: "Dubai, United Arab Emirates",
      keywords: "DHA nursing exam, DOH Abu Dhabi licence, SCFHS Mumaris plus, DataFlow PSV nursing, Prometric nursing exam preparation",
      heroBg: "#0E6E73", rail: "#D9B45B", ink: "#0E6E73" }
  };
  const globalDataPath = path.join(DATA_DIR, "global-nursing.json");
  const COUNTRY_FLAGSHIP_PLATES = {
    "united-kingdom-nmc": `${SITE_URL}/assets/images/medical-illustrations/hub-uk-nmc-pathway-news2.webp`,
    "united-states-nclex": `${SITE_URL}/assets/images/medical-illustrations/nclex-foreign-rn-licensure-roadmap.webp`,
    "canada-nnas-nclex": `${SITE_URL}/assets/images/medical-illustrations/hub-canada-nnas-rexpn.webp`,
    "australia-ahpra-nmba": `${SITE_URL}/assets/images/medical-illustrations/hub-australia-oba-isbar.webp`,
    "kenya-nck": `${SITE_URL}/assets/images/medical-illustrations/hub-kenya-nck-pathway.webp`,
    "uganda-unmc-uhpab": `${SITE_URL}/assets/images/medical-illustrations/hub-uganda-unmc-pathway.webp`,
    "tanzania-tnmc": `${SITE_URL}/assets/images/medical-illustrations/hub-tanzania-tnmc-pathway.webp`,
    "gulf-dha-doh-scfhs": `${SITE_URL}/assets/images/medical-illustrations/hub-gulf-dha-doh-scfhs.webp`
  };
  const COUNTRY_HUB_ROUTE = {
    "united-kingdom-nmc": "/nursing-uk",
    "united-states-nclex": "/nursing-usa",
    "canada-nnas-nclex": "/nursing-canada",
    "australia-ahpra-nmba": "/nursing-australia",
    "kenya-nck": "/nursing-kenya",
    "uganda-unmc-uhpab": "/nursing-uganda",
    "tanzania-tnmc": "/nursing-tanzania",
    "gulf-dha-doh-scfhs": "/nursing-gulf"
  };
  if (fs.existsSync(globalDataPath)) {
    fs.rmSync(path.join(ROOT, "global-nursing"), { recursive: true, force: true });
    fs.rmSync(path.join(ROOT, "seo"), { recursive: true, force: true });
    for (const route of Object.values(COUNTRY_HUB_ROUTE)) {
      fs.rmSync(path.join(ROOT, route.slice(1)), { recursive: true, force: true });
    }
    const countries = JSON.parse(fs.readFileSync(globalDataPath, "utf8")).countries || [];
    for (const c of countries) {
      const hubRoute = COUNTRY_HUB_ROUTE[c.slug] || `/global-nursing/${c.slug}`;
      const canonical = `${SITE_URL}${hubRoute}`;
      const imageUrl = COUNTRY_FLAGSHIP_PLATES[c.slug] || DEFAULT_IMG;
      const identity = COUNTRY_IDENTITY[c.slug] || COUNTRY_IDENTITY["uganda-unmc-uhpab"];
      // "Nursing in the United Kingdom", not "Nursing in United Kingdom".
      const theCountry = /^(United |UAE)/.test(c.country) ? `the ${c.country}` : c.country;
      urls.push({ loc: canonical, priority: "0.85" });
      const stepsHtml = (c.steps || []).map((s) => `<li>${esc(s)}</li>`).join("");
      const docsHtml = (c.documents || []).map((d) => `<li>${esc(d)}</li>`).join("");
      const html = buildHtml({
        title: `Becoming a Nurse in ${c.country} (${c.council}) | Nursing Uganda`,
        description: c.summary,
        canonicalUrl: canonical,
        imageUrl,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
                { "@type": "ListItem", position: 2, name: "Global Nursing Pathways", item: `${SITE_URL}/global-nursing` },
                { "@type": "ListItem", position: 3, name: c.country, item: canonical }
              ]
            },
            {
              "@type": "Article",
              headline: `How to Become a Registered Nurse in ${c.country}`,
              description: c.summary,
              author: { "@type": "Organization", name: "Nursing Uganda", sameAs: SITE_URL },
              url: canonical
            }
          ]
        },
        lang: identity.lang,
        geoRegion: identity.geoRegion,
        geoPlace: identity.geoPlace,
        keywords: identity.keywords,
        heroBg: identity.heroBg,
        rail: identity.rail,
        ink: identity.ink,
        bodyHtml: `
          <header class="hero">
            <div class="wrap" style="padding:0">
              <div class="eyebrow">${esc(c.region)} &middot; ${esc(c.council)}</div>
              <h1>Nursing in ${esc(theCountry)}</h1>
              <p>${esc(c.summary)}</p>
              <a class="btn" href="/topics">Browse 779 nursing study topics</a>
              <a class="btn btn-alt" href="/global-nursing">Compare all 8 countries</a>
            </div>
          </header>
          <main class="wrap">
            <h2>At a glance</h2>
            <dl class="facts">
              <div><dt>Qualifying exam</dt><dd>${esc(c.examRequired)}</dd></div>
              <div><dt>Language requirement</dt><dd>${esc(c.languageTest)}</dd></div>
              <div><dt>Laboratory units</dt><dd>${esc(c.unitSystem)}</dd></div>
              <div><dt>Typical timeline</dt><dd>${esc(c.timeline)}</dd></div>
            </dl>
            <h2>Step-by-step roadmap</h2>
            <ol>${stepsHtml}</ol>
            <h2>Document checklist</h2>
            <ul>${docsHtml}</ul>
            <p class="refs">Licensure rules, English thresholds and fees change. Confirm every figure on the official council portal before you pay: <a href="${esc(c.officialUrl || "/global-nursing")}" rel="nofollow noopener">${esc(c.council)}</a>.</p>
            ${HUB_FOOTER_LINKS}
          </main>`
      });
      const outPath = path.join(ROOT, "seo", hubRoute.slice(1), "index.html");
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, html);
    }
  }

  // Canonical public article for each of the 779 lesson bodies (/topics/<slug>).
  const lessonsIndexPath = path.join(DATA_DIR, "canonical-lessons-index.json");
  if (fs.existsSync(lessonsIndexPath)) {
    const lessons = JSON.parse(fs.readFileSync(lessonsIndexPath, "utf8"));
    for (const lesson of Array.isArray(lessons) ? lessons : []) {
      if (!lesson?.slug) continue;
      urls.push({ loc: `${SITE_URL}/topics/${lesson.slug}`, priority: "0.75" });
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemapXml);
  console.log(`Generated ${catalog.courses.length} course SEO pages, ${ebooks.length} eBook SEO pages, and sitemap.xml (${urls.length} URLs).`);
}

main();
