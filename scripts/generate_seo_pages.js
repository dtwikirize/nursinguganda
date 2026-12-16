#!/usr/bin/env node
/**
 * Generates clean, AdSense-safe canonical static SEO pages, sitemap.xml, and sitemap-images.xml:
 *  - 85 Course Landing pages (/course/<slug>/index.html) with Course + Breadcrumb Schema
 *  - 87 Free Referenced eBook pages (/ebooks/<slug>/index.html) with Book + Breadcrumb Schema
 *  - 8 Country Licensure Hub pages (/seo/nursing-<country>/index.html) with Article + Breadcrumb Schema
 *  - 2 NCLEX-RN Hub pages (/seo/nclex-rn/index.html & /seo/nclex-rn/exams/index.html)
 *  - 779 Canonical Clinical Study Topic pages (/seo/topics/<slug>/index.html) with MedicalWebPage Schema
 *  - Clean sitemap.xml & sitemap-images.xml (covering curated medical diagrams, Wikiversity plates & 146 OSCE instruments)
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

/** Escapes HTML and converts inline **bold** markers into <strong> tags. */
function richInline(val) {
  return esc(val).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function toAbsUrl(webPath) {
  if (!webPath) return DEFAULT_IMG;
  if (/^https?:\/\//i.test(webPath)) return webPath;
  return `${SITE_URL}${webPath.startsWith("/") ? "" : "/"}${webPath}`;
}

function buildHtml({
  title,
  description,
  canonicalUrl,
  imageUrl = DEFAULT_IMG,
  ogType = "article",
  jsonLd = null,
  bodyHtml,
  lang = "en-UG",
  geoRegion = "UG",
  geoPlace = "Kampala, Uganda",
  keywords = "nursing courses Uganda, UNMEB past papers, UHPAB revision Uganda, midwifery courses Uganda, Uganda Clinical Guidelines 2023",
  heroBg = "#1c1d1f",
  rail = "#a137f2",
  ink = "#4c1d95"
}) {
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
    body{font-family:Inter,system-ui,sans-serif;margin:0;color:#1c1d1f;background:#fff;line-height:1.65}
    .wrap{max-width:920px;margin:0 auto;padding:32px 20px}
    .hero{background:${heroBg};color:#fff;padding:36px 20px;border-bottom:4px solid ${rail}}
    .hero .eyebrow{font-size:0.82rem;letter-spacing:.04em;text-transform:uppercase;opacity:.85}
    .hero p{max-width:65ch;opacity:.92}
    .btn{display:inline-block;background:#fff;color:${heroBg};padding:11px 18px;font-weight:700;text-decoration:none;border-radius:6px;margin-top:14px;margin-right:10px}
    .btn-alt{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.5)}
    .facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1px;background:#e2e8f0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin:22px 0 4px}
    .facts div{background:#fff;padding:12px 16px}
    .facts dt{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:#64748b;font-weight:700}
    .facts dd{margin:4px 0 0;font-weight:700;color:#0f172a;font-size:.92rem}
    .refs{background:#f7f9fa;border-left:4px solid ${rail};padding:16px 20px;margin-top:28px}
    .nav{display:flex;flex-wrap:wrap;gap:14px;padding:16px 0;border-top:1px solid #d1d7dc;margin-top:32px;font-size:0.9rem}
    .nav a{color:${ink};text-decoration:none;font-weight:600}
    h1{margin:0 0 10px;font-size:1.9rem;line-height:1.25}
    h2{margin-top:28px;padding-left:10px;border-left:4px solid ${rail};font-size:1.3rem}
    h3{margin-top:20px;font-size:1.08rem}
    ol,ul,p{max-width:72ch}
    figure{margin:20px 0;padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;max-width:720px}
    figure img{max-width:100%;height:auto;display:block;border-radius:4px}
    figcaption{font-size:.84rem;color:#334155;margin-top:8px}
    .attr{font-size:.75rem;color:#64748b;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin:18px 0;font-size:.9rem}
    th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;vertical-align:top}
    th{background:#f1f5f9;font-weight:700}
    .related{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:16px}
    .related a{display:block;padding:10px 12px;border:1px solid #e2e8f0;border-radius:6px;color:${ink};text-decoration:none;font-weight:600;font-size:.9rem}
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
    <a href="/courses">85 Nursing Courses</a>
    <a href="/topics">779 Nurse Topics</a>
    <a href="/nclex-rn">NCLEX-RN Academy</a>
    <a href="/mock-exams">109 UHPAB/UNMEB Past Papers (.pdf)</a>
    <a href="/quizzes">Free Mixed Topic Quizzes</a>
    <a href="/ebooks">87 Free eBooks (.pdf)</a>
    <a href="/dictionary">A-Z Medical Dictionary</a>
    <a href="/medical-images">Medical Images Atlas</a>
    <a href="/instruments">146 OSCE Instruments</a>
    <a href="/clinical-tools">Dosage Calculator</a>
    <a href="/templates">Printable Ward PDFs</a>
    <a href="/global-nursing">Global Nursing (8 Countries)</a>
    <a href="/about">About</a>
    <a href="/contact">Contact</a>
  </nav>`;

/** Renders structured lesson sections into clean semantic HTML for search crawlers. */
function renderLessonSectionsHtml(sections = []) {
  const parts = [];
  for (const sec of sections) {
    if (!sec) continue;
    if (sec.title) {
      parts.push(`<h2>${esc(sec.title)}</h2>`);
    }
    const blocks = Array.isArray(sec.blocks) ? sec.blocks : [];
    let bulletBuf = [];
    const flushBullets = () => {
      if (bulletBuf.length > 0) {
        parts.push(`<ul>${bulletBuf.map((b) => `<li>${b}</li>`).join("")}</ul>`);
        bulletBuf = [];
      }
    };

    for (const b of blocks) {
      if (!b) continue;
      if (b.type === "bullet" && b.text) {
        bulletBuf.push(richInline(b.text));
        continue;
      }
      flushBullets();

      if (b.type === "subheading" && b.text) {
        parts.push(`<h3>${richInline(b.text)}</h3>`);
      } else if (b.type === "paragraph" && b.text) {
        parts.push(`<p>${richInline(b.text)}</p>`);
      } else if (b.type === "figure" && b.src) {
        const attr = b.attribution?.license
          ? `<div class="attr">Credit: ${esc(b.attribution.author || "Author")} &middot; Licence: ${
              b.attribution.licenseUrl
                ? `<a href="${esc(b.attribution.licenseUrl)}" rel="noopener noreferrer">${esc(b.attribution.license)}</a>`
                : esc(b.attribution.license)
            }${
              b.attribution.sourceUrl
                ? ` &middot; <a href="${esc(b.attribution.sourceUrl)}" rel="noopener noreferrer">${esc(b.attribution.source || "Source")}</a>`
                : ""
            }${b.attribution.modified ? ` &middot; ${esc(b.attribution.modified)}` : ""}</div>`
          : "";
        parts.push(
          `<figure><img src="${esc(b.src)}" alt="${esc(b.alt || b.caption || "Clinical diagram")}" loading="lazy" />${
            b.caption ? `<figcaption>${richInline(b.caption)}</figcaption>` : ""
          }${attr}</figure>`
        );
      } else if (b.type === "table" && Array.isArray(b.rows)) {
        const titleHtml = b.title ? `<h3>${richInline(b.title)}</h3>` : "";
        const headHtml = Array.isArray(b.headers) && b.headers.length
          ? `<thead><tr>${b.headers.map((h) => `<th>${richInline(h)}</th>`).join("")}</tr></thead>`
          : "";
        const rowsHtml = b.rows
          .map(
            (row) =>
              `<tr>${(Array.isArray(row) ? row : [])
                .map((cell) => {
                  const txt = Array.isArray(cell) ? cell.map(richInline).join("<br/>") : richInline(cell);
                  return `<td>${txt}</td>`;
                })
                .join("")}</tr>`
          )
          .join("");
        parts.push(`${titleHtml}<table>${headHtml}<tbody>${rowsHtml}</tbody></table>`);
      }
    }
    flushBullets();
  }
  return parts.join("\n");
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "catalog.json"), "utf8"));
  const ebooks = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "ebooks.json"), "utf8")).ebooks || [];

  // Map page URL -> array of { loc, title, caption } for sitemap-images.xml
  const pageImagesMap = new Map();
  const addPageImage = (pageUrl, imgLoc, title, caption) => {
    if (!pageUrl || !imgLoc) return;
    const absImg = toAbsUrl(imgLoc);
    if (!pageImagesMap.has(pageUrl)) pageImagesMap.set(pageUrl, []);
    const list = pageImagesMap.get(pageUrl);
    if (list.length >= 980) return; // Google Image Sitemap max is 1,000 images per <url>
    if (list.some((x) => x.loc === absImg)) return;
    list.push({
      loc: absImg,
      title: String(title || "").trim().slice(0, 140),
      caption: String(caption || "").trim().slice(0, 260)
    });
  };

  // Remove legacy duplicate courses/ static dump so /courses routes cleanly to SPA
  fs.rmSync(path.join(ROOT, "courses"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "course"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "ebooks"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "global-nursing"), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, "seo"), { recursive: true, force: true });

  const urls = [
    { loc: `${SITE_URL}/`, priority: "1.0" },
    { loc: `${SITE_URL}/courses`, priority: "0.9" },
    { loc: `${SITE_URL}/topics`, priority: "0.9" },
    { loc: `${SITE_URL}/nclex-rn`, priority: "0.95" },
    { loc: `${SITE_URL}/nclex-rn/exams`, priority: "0.9" },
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

  // Cache parsed course JSONs so both /course/<slug> and 779 /topics/<slug> reuse them in memory
  const courseCache = new Map();

  // 1. Generate canonical Course Landing SEO pages (/course/<slug>/index.html)
  for (const c of catalog.courses) {
    const courseJsonPath = path.join(DATA_DIR, "courses", `${c.slug}.json`);
    if (!fs.existsSync(courseJsonPath)) continue;
    const courseData = JSON.parse(fs.readFileSync(courseJsonPath, "utf8"));
    courseCache.set(c.slug, courseData);

    const canonical = `${SITE_URL}/course/${c.slug}`;
    urls.push({ loc: canonical, priority: "0.8" });

    const syllabusHtml = (courseData.topicGroups || [])
      .map(
        (g) =>
          `<h3>${esc(g.title)}</h3><ul>${(g.topics || [])
            .map(
              (t) =>
                `<li><a href="/topics/${esc(t.slug)}">${esc(t.title)}</a> (${t.readMinutes} min${
                  t.isFreePreview ? " · Free Preview" : ""
                })</li>`
            )
            .join("")}</ul>`
      )
      .join("");

    const refsHtml = (courseData.references || [])
      .map((r) => `<li>${esc(r.citation)}</li>`)
      .join("");

    const courseImage = toAbsUrl(c.thumbnail);
    addPageImage(canonical, courseImage, c.title, c.subtitle);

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

  // 2. Generate canonical Free eBook SEO pages (/ebooks/<slug>/index.html)
  for (const eb of ebooks) {
    const canonical = `${SITE_URL}/ebooks/${eb.slug}`;
    urls.push({ loc: canonical, priority: "0.85" });

    const chaptersHtml = (eb.chapters || [])
      .map((ch) => `<h2>Chapter ${ch.chapterNumber}: ${esc(ch.title)}</h2><p>${esc(ch.excerpt)}</p>`)
      .join("");

    const refsHtml = (eb.references || [])
      .map((r) => `<li>${esc(r.citation)}</li>`)
      .join("");

    const ebImg = toAbsUrl(eb.coverImage);
    if (eb.coverImage) {
      addPageImage(canonical, ebImg, eb.title, eb.subtitle);
    }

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
            ${
              originals.has(eb.slug)
                ? `<a class="btn btn-alt" href="${esc(originals.get(eb.slug).url)}" download>Download Original Textbook (.pdf) &middot; ${originals.get(eb.slug).pages} pp., ${formatMb(originals.get(eb.slug).bytes)}</a>`
                : ""
            }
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

  // 3. Generate NCLEX-RN Academy & CAT Exams crawler SEO pages (/seo/nclex-rn/...)
  const nclexImg = `${SITE_URL}/assets/images/medical-illustrations/nclex-ngn-cat-question-formats.webp`;
  const nclexRoadmapImg = `${SITE_URL}/assets/images/medical-illustrations/nclex-foreign-rn-licensure-roadmap.webp`;
  const nclexCurriculumImg = `${SITE_URL}/assets/images/medical-illustrations/nclex-24week-curriculum-value-map.webp`;
  addPageImage(`${SITE_URL}/nclex-rn`, nclexImg, "Next-Gen NCLEX-RN CAT Question Formats", "Next-Gen NCLEX-RN clinical judgment question types and adaptive CAT blueprint.");
  addPageImage(`${SITE_URL}/nclex-rn`, nclexRoadmapImg, "Foreign-Trained RN to US Licensure Roadmap", "Step-by-step credential evaluation, ATT, Pearson VUE NCLEX-RN, and visa sponsorship pathway.");
  addPageImage(`${SITE_URL}/nclex-rn`, nclexCurriculumImg, "24-Week NCLEX-RN Study Curriculum Map", "Structured 16-unit, 24-week Next-Gen NCLEX-RN mastery schedule.");

  const nclexCoursePath = path.join(DATA_DIR, "nclex-rn-course.json");
  const nclexUnits = fs.existsSync(nclexCoursePath)
    ? JSON.parse(fs.readFileSync(nclexCoursePath, "utf8")).units || []
    : [];
  const nclexSyllabusHtml = nclexUnits
    .map(
      (u, idx) =>
        `<h3>Unit ${idx + 1}: ${esc(u.title)}</h3><p>${esc(u.subtitle || u.summary || "")}</p>`
    )
    .join("");

  const nclexHtml = buildHtml({
    title: "NCLEX-RN Complete 16-Unit Academy & Next-Gen CAT Prep | Nursing Uganda",
    description:
      "Prepare for US, Canadian & Australian RN licensure: 16 structured Next-Gen NCLEX-RN units, 48 high-yield clinical judgment topics, 54 visual plates, 24-week study tracker, and 4 adaptive CAT mock exams.",
    canonicalUrl: `${SITE_URL}/nclex-rn`,
    imageUrl: nclexImg,
    ogType: "website",
    lang: "en-US",
    geoRegion: "US",
    geoPlace: "United States",
    keywords: "NCLEX-RN preparation, Next Gen NCLEX course, foreign nurse NCLEX review, NGN clinical judgment, CAT practice exam nursing",
    heroBg: "#0A2342",
    rail: "#2563EB",
    ink: "#1D4ED8",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Course",
      name: "NCLEX-RN Complete 16-Unit Academy",
      description:
        "Next-Gen NCLEX-RN preparation featuring 16 clinical units, 48 topics, 54 clinical diagrams, and 4 adaptive CAT mock exams aligned with the NCSBN Test Plan.",
      provider: { "@type": "EducationalOrganization", name: "Nursing Uganda", sameAs: SITE_URL },
      url: `${SITE_URL}/nclex-rn`
    },
    bodyHtml: `
      <header class="hero">
        <div class="wrap" style="padding:0">
          <div class="eyebrow">International RN Licensure · US, Canada &amp; Australia</div>
          <h1>Next-Gen NCLEX-RN Complete 16-Unit Academy</h1>
          <p>Master the NCSBN Clinical Judgment Measurement Model (CJMM), high-yield pharmacology, physiological adaptation, prioritization &amp; delegation, and 4 full-length Computer Adaptive Testing (CAT) exams.</p>
          <a class="btn" href="/nclex-rn">Open NCLEX-RN Academy</a>
          <a class="btn btn-alt" href="/nclex-rn/exams">Try Adaptive CAT Mock Exams</a>
        </div>
      </header>
      <main class="wrap">
        <h2>16-Unit Next-Gen NCLEX-RN Curriculum</h2>
        ${nclexSyllabusHtml || "<p>16 comprehensive units covering Safe & Effective Care, Health Promotion, Psychosocial Integrity, and Physiological Integrity.</p>"}
        ${HUB_FOOTER_LINKS}
      </main>`
  });
  fs.mkdirSync(path.join(ROOT, "seo", "nclex-rn", "exams"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "seo", "nclex-rn", "index.html"), nclexHtml);

  const nclexExamsHtml = buildHtml({
    title: "Next-Gen NCLEX-RN Practice CAT Exams & NGN Case Studies | Nursing Uganda",
    description:
      "Practice timed and tutor-mode Computer Adaptive Testing (CAT) NCLEX-RN mock exams featuring 6-question unfolding NGN case studies, bow-tie items, matrix grids, and clinical rationales.",
    canonicalUrl: `${SITE_URL}/nclex-rn/exams`,
    imageUrl: nclexImg,
    ogType: "website",
    lang: "en-US",
    geoRegion: "US",
    geoPlace: "United States",
    keywords: "NCLEX CAT practice exam, Next Gen NCLEX case studies, NGN bow tie questions, free NCLEX sample test",
    heroBg: "#0A2342",
    rail: "#2563EB",
    ink: "#1D4ED8",
    bodyHtml: `
      <header class="hero">
        <div class="wrap" style="padding:0">
          <div class="eyebrow">NCSBN Next-Gen Format · Adaptive CAT Simulator</div>
          <h1>Next-Gen NCLEX-RN Practice CAT Exams</h1>
          <p>Simulate real Pearson VUE NCLEX-RN exam conditions with adaptive difficulty, unfolding 6-step clinical judgment case studies, SATA partial-credit scoring, and illustrated rationales.</p>
          <a class="btn" href="/nclex-rn/exams">Launch CAT Exam Simulator</a>
          <a class="btn btn-alt" href="/nclex-rn">View 16-Unit Study Curriculum</a>
        </div>
      </header>
      <main class="wrap">
        <h2>Included Assessment Formats</h2>
        <ul>
          <li>Unfolding 6-Question Clinical Judgment Case Studies (Recognize Cues to Evaluate Outcomes)</li>
          <li>Next-Gen Bow-Tie, Extended Multiple Response (SATA), and Matrix Grid Questions</li>
          <li>Tutor Mode with Step-by-Step Clinical Rationales and SI / US Conventional Lab Values</li>
        </ul>
        ${HUB_FOOTER_LINKS}
      </main>`
  });
  fs.writeFileSync(path.join(ROOT, "seo", "nclex-rn", "exams", "index.html"), nclexExamsHtml);

  // 3b. Pre-render Legal, Privacy, Editorial, About & Contact Trust pages (/seo/<slug>/index.html)
  // Ensures AdSense automated policy bots (Mediapartners-Google / Googlebot) read full statutory
  // AdSense cookie disclosures, medical disclaimers, non-affiliation notices, and contact details in plain HTML.
  const TRUST_SEO_PAGES = [
    {
      slug: "about",
      title: "About Nursing Uganda & Institutional Non-Affiliation | Nursing Uganda",
      description: "Learn about Nursing Uganda's independent clinical revision mission in Kampala, Uganda: 85 courses, 779 clinical study topics, 87 free referenced eBooks, and 109 past papers.",
      bodyHtml: `
        <header class="hero"><div class="wrap" style="padding:0"><div class="eyebrow">Independent Nursing &amp; Midwifery Education · Kampala, Uganda</div><h1>About Nursing Uganda</h1><p>Structured supplementary nursing and midwifery education tailored for Ugandan, East African, and international learners.</p></div></header>
        <main class="wrap">
          <h2>1. Our Educational Mission</h2>
          <p>Nursing Uganda (nursinguganda.com) provides ${catalog.courses.length} structured course units, 779 clinical study topics, 146-item visual OSCE instrument atlases, self-assessment quizzes, ${ebooks.length} referenced eBooks, and 109 UNMEB/UHPAB &amp; international licensing study modules to support Certificate, Diploma, BScN, and international RN learners.</p>
          <h2>2. Independent Platform Notice (Non-Affiliation)</h2>
          <p>Nursing Uganda is an independent educational technology platform based in Kampala, Uganda. We are NOT an examining body, degree-granting institution, or statutory regulator, and are not officially endorsed by or affiliated with UNMEB, UHPAB, UNMC, the Ministry of Health Uganda (MoH), NCHE, NCSBN, or the UK NMC.</p>
          <h2>3. Evidence-Based Curriculum Structure</h2>
          <p>Every course unit, free study eBook, and medical dictionary entry is organized around published syllabi and cross-checked against Uganda Clinical Guidelines (MoH 2023), WHO maternal/child manuals, Saunders &amp; NCSBN clinical judgment frameworks, OpenStax, and Open RN clinical textbooks.</p>
          ${HUB_FOOTER_LINKS}
        </main>`
    },
    {
      slug: "editorial-policy",
      title: "Editorial & Clinical Review Policy (UCG 2023 & WHO Aligned) | Nursing Uganda",
      description: "How Nursing Uganda verifies clinical accuracy, attributes Creative Commons medical illustrations, and prioritizes national clinical guidelines.",
      bodyHtml: `
        <header class="hero"><div class="wrap" style="padding:0"><div class="eyebrow">Clinical Governance &amp; Source Attribution</div><h1>Editorial &amp; Clinical Guideline Policy</h1><p>How Nursing Uganda verifies accuracy, handles national clinical guidelines, and separates revision aid from bedside authority.</p></div></header>
        <main class="wrap">
          <h2>1. Authoritative Primary Clinical Sources</h2>
          <p>Study materials cite Uganda Clinical Guidelines 2023 (Ministry of Health Uganda), UNMEB/UHPAB syllabi, UNMC Scope of Practice, WHO Guidelines, Open RN, OpenStax, and the WikiJournal of Medicine on Wikiversity.</p>
          <h2>2. Medical Illustration Sources &amp; Licensing</h2>
          <p>Clinical plates are either drawn in-house or reproduced from openly licensed collections including the Medical gallery of Blausen Medical 2014 (WikiJournal of Medicine / Wikiversity) under Creative Commons Attribution and Attribution-ShareAlike licences, with full author and licence credit displayed alongside every figure.</p>
          <h2>3. Corrections &amp; Clinical Review Desk</h2>
          <p>Report any clinical guideline update or correction to <a href="mailto:editorial@nursinguganda.com">editorial@nursinguganda.com</a>.</p>
          ${HUB_FOOTER_LINKS}
        </main>`
    },
    {
      slug: "privacy-policy",
      title: "Privacy & Cookies Policy (Data Protection & Google AdSense Notice) | Nursing Uganda",
      description: "How nursinguganda.com protects personal data under the Uganda Data Protection & Privacy Act 2019 and GDPR, including Google AdSense cookie disclosures and opt-out controls.",
      bodyHtml: `
        <header class="hero"><div class="wrap" style="padding:0"><div class="eyebrow">Data Protection &amp; Cookie Disclosure</div><h1>Privacy Policy &amp; Data Protection Notice</h1><p>How nursinguganda.com collects, secures, and protects your personal data under the Uganda Data Protection and Privacy Act 2019 and international standards.</p></div></header>
        <main class="wrap">
          <h2>1. Data Controller &amp; Contact Information</h2>
          <p>Nursing Uganda (Kampala, Republic of Uganda) operates https://nursinguganda.com. For privacy, data export, or account deletion requests, email <a href="mailto:support@nursinguganda.com">support@nursinguganda.com</a>.</p>
          <h2>2. Personal Data We Collect</h2>
          <p>We collect account identity details (name, email, hashed credentials or Google OAuth identifier), academic progress &amp; quiz records, PayPal transaction references (never raw payment card numbers), and security/anti-abuse logs.</p>
          <h2>3. Cookies, Local Storage &amp; Google AdSense Advertising</h2>
          <p>Nursing Uganda uses strictly necessary authentication session cookies and browser localStorage. Free educational resource hubs (Free eBooks, Clinical Study Topics, Medical Dictionary, Instrument Atlas, and Clinical Tools) may display advertisements served by Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to nursinguganda.com or other websites. Google's use of advertising cookies enables it and its partners to serve ads to our users based on their visit to nursinguganda.com and/or other sites on the Internet.</p>
          <p>Users may opt out of personalized advertising at any time by selecting Essential Only in our site Cookie Preferences, by visiting <a href="https://adssettings.google.com" rel="noopener noreferrer">Google Ads Settings</a>, or by visiting <a href="https://www.aboutads.info" rel="noopener noreferrer">www.aboutads.info</a>. Paid course players, /login, /cart, /checkout, and /my-learning remain strictly ad-free.</p>
          ${HUB_FOOTER_LINKS}
        </main>`
    },
    {
      slug: "terms",
      title: "Terms of Service, Medical Disclaimer & Certificate Policy | Nursing Uganda",
      description: "Educational terms of use, strict clinical & medical disclaimer, refund policy, and Certificate of Study Completion scope for Nursing Uganda.",
      bodyHtml: `
        <header class="hero"><div class="wrap" style="padding:0"><div class="eyebrow">Terms of Use &amp; Clinical Disclaimer</div><h1>Terms of Service &amp; Medical Disclaimer</h1><p>Binding educational terms, medical disclaimers, intellectual property rules, and refund policy governing nursinguganda.com.</p></div></header>
        <main class="wrap">
          <h2>1. Strict Medical &amp; Clinical Disclaimer</h2>
          <p>All notes, illustrations, eBooks, instrument plates, drug dosage calculators, quizzes, and mock exams on Nursing Uganda are strictly supplementary educational aids and do not constitute medical advice, diagnosis, or prescription. Always verify dosages and clinical interventions against official Ministry of Health guidelines and licensed prescriber orders.</p>
          <h2>2. Certificate of Study Completion Scope</h2>
          <p>Digital Certificates of Study Completion attest solely to self-paced revision on Nursing Uganda and do not confer academic credit, UNMEB transcripts, or UNMC licensure.</p>
          <h2>3. Payments, Access &amp; Refunds</h2>
          <p>Payments are processed securely via PayPal. Billing inquiries or duplicate charge issues reported within 7 days to <a href="mailto:support@nursinguganda.com">support@nursinguganda.com</a> are reviewed promptly.</p>
          ${HUB_FOOTER_LINKS}
        </main>`
    },
    {
      slug: "contact",
      title: "Contact Student Support, Clinical Editorial & Legal Desk | Nursing Uganda",
      description: "Contact Nursing Uganda in Kampala, Uganda: support@nursinguganda.com for student & billing help, or editorial@nursinguganda.com for clinical review.",
      bodyHtml: `
        <header class="hero"><div class="wrap" style="padding:0"><div class="eyebrow">Kampala, Republic of Uganda · Mon–Sat Support</div><h1>Contact, Support &amp; Legal Compliance Desk</h1><p>Reach student billing support, clinical reviewers, or our data protection desk.</p></div></header>
        <main class="wrap">
          <h2>Direct Contact Channels</h2>
          <ul>
            <li><strong>Student &amp; Billing Support:</strong> <a href="mailto:support@nursinguganda.com">support@nursinguganda.com</a></li>
            <li><strong>Clinical Editorial &amp; Corrections Desk:</strong> <a href="mailto:editorial@nursinguganda.com">editorial@nursinguganda.com</a></li>
            <li><strong>Location &amp; Hours:</strong> Kampala, Republic of Uganda · Monday–Saturday (24–48h response SLA)</li>
          </ul>
          ${HUB_FOOTER_LINKS}
        </main>`
    }
  ];

  for (const tp of TRUST_SEO_PAGES) {
    const tpOut = path.join(ROOT, "seo", tp.slug, "index.html");
    fs.mkdirSync(path.dirname(tpOut), { recursive: true });
    fs.writeFileSync(
      tpOut,
      buildHtml({
        title: tp.title,
        description: tp.description,
        canonicalUrl: `${SITE_URL}/${tp.slug}`,
        ogType: "website",
        bodyHtml: tp.bodyHtml
      })
    );
  }

  // 4. Generate Global Nursing Licensure SEO pages (/seo/nursing-<country>/index.html)
  const COUNTRY_IDENTITY = {
    "united-kingdom-nmc": {
      lang: "en-GB",
      geoRegion: "GB",
      geoPlace: "London, United Kingdom",
      keywords: "NMC CBT revision, NMC OSCE preparation, UK nurse registration for international nurses, NEWS2 escalation, IELTS 7.0 nursing",
      heroBg: "#0A1F44",
      rail: "#005EB8",
      ink: "#005EB8"
    },
    "united-states-nclex": {
      lang: "en-US",
      geoRegion: "US",
      geoPlace: "United States",
      keywords: "NCLEX-RN preparation, Next Gen NCLEX, CGFNS credential evaluation, US RN licensure for foreign nurses, EB-3 nurse visa",
      heroBg: "#991B1B",
      rail: "#0A2342",
      ink: "#991B1B"
    },
    "canada-nnas-nclex": {
      lang: "en-CA",
      geoRegion: "CA",
      geoPlace: "Canada",
      keywords: "NNAS application, NCLEX-RN Canada, REx-PN preparation, CNO registration, BCCNM registration, CELBAN nursing English",
      heroBg: "#14181D",
      rail: "#C8102E",
      ink: "#C8102E"
    },
    "australia-ahpra-nmba": {
      lang: "en-AU",
      geoRegion: "AU",
      geoPlace: "Australia",
      keywords: "Ahpra IQNM pathway, NMBA outcomes based assessment, Australia nursing OSCE Adelaide, NSQHS standards, ISBAR handover",
      heroBg: "#8A3B12",
      rail: "#FFB81C",
      ink: "#A14616"
    },
    "kenya-nck": {
      lang: "en-KE",
      geoRegion: "KE",
      geoPlace: "Nairobi, Kenya",
      keywords: "Nursing Council of Kenya licensure, KRCHN exam revision, NCK portal registration, KEML protocols, KEPI immunisation",
      heroBg: "#046A38",
      rail: "#BB0000",
      ink: "#046A38"
    },
    "uganda-unmc-uhpab": {
      lang: "en-UG",
      geoRegion: "UG",
      geoPlace: "Kampala, Uganda",
      keywords: "UHPAB past papers, UNMEB revision Uganda, UNMC registration, Uganda Clinical Guidelines 2023, nursing courses Uganda",
      heroBg: "#1A1208",
      rail: "#F2C200",
      ink: "#8A6A00"
    },
    "tanzania-tnmc": {
      lang: "en-TZ",
      geoRegion: "TZ",
      geoPlace: "Dodoma, Tanzania",
      keywords: "TNMC licensing examination, NACTVET equivalence nursing, Tanzania standard treatment guidelines, TNMC-OIS registration",
      heroBg: "#0C6291",
      rail: "#FDC500",
      ink: "#0C6291"
    },
    "gulf-dha-doh-scfhs": {
      lang: "en-AE",
      geoRegion: "AE",
      geoPlace: "Dubai, United Arab Emirates",
      keywords: "DHA nursing exam, DOH Abu Dhabi licence, SCFHS Mumaris plus, DataFlow PSV nursing, Prometric nursing exam preparation",
      heroBg: "#0E6E73",
      rail: "#D9B45B",
      ink: "#0E6E73"
    }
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
    for (const route of Object.values(COUNTRY_HUB_ROUTE)) {
      fs.rmSync(path.join(ROOT, route.slice(1)), { recursive: true, force: true });
    }
    const countries = JSON.parse(fs.readFileSync(globalDataPath, "utf8")).countries || [];
    for (const c of countries) {
      const hubRoute = COUNTRY_HUB_ROUTE[c.slug] || `/global-nursing/${c.slug}`;
      const canonical = `${SITE_URL}${hubRoute}`;
      const imageUrl = COUNTRY_FLAGSHIP_PLATES[c.slug] || DEFAULT_IMG;
      const identity = COUNTRY_IDENTITY[c.slug] || COUNTRY_IDENTITY["uganda-unmc-uhpab"];
      const theCountry = /^(United |UAE)/.test(c.country) ? `the ${c.country}` : c.country;
      urls.push({ loc: canonical, priority: "0.85" });
      addPageImage(canonical, imageUrl, `Becoming a Registered Nurse in ${c.country} (${c.council})`, c.summary);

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

  // 5. Pre-render all 779 Canonical Clinical Study Topic pages (/seo/topics/<slug>/index.html)
  const lessonsIndexPath = path.join(DATA_DIR, "canonical-lessons-index.json");
  let topicPagesCount = 0;
  if (fs.existsSync(lessonsIndexPath)) {
    const lessonsIndex = JSON.parse(fs.readFileSync(lessonsIndexPath, "utf8"));
    const list = Array.isArray(lessonsIndex) ? lessonsIndex : [];

    // Group by category for fast related-topic internal links
    const byCategory = new Map();
    for (const item of list) {
      if (!item?.slug) continue;
      const cat = item.category || "Clinical Study";
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat).push(item);
    }

    for (const entry of list) {
      if (!entry?.slug) continue;
      const canonical = `${SITE_URL}/topics/${entry.slug}`;
      urls.push({ loc: canonical, priority: "0.75" });

      let cData = courseCache.get(entry.courseSlug);
      if (!cData && entry.courseSlug) {
        const p = path.join(DATA_DIR, "courses", `${entry.courseSlug}.json`);
        if (fs.existsSync(p)) {
          cData = JSON.parse(fs.readFileSync(p, "utf8"));
          courseCache.set(entry.courseSlug, cData);
        }
      }

      let lesson = null;
      if (cData?.lessons) {
        lesson = Array.isArray(cData.lessons)
          ? cData.lessons.find((l) => l.slug === entry.slug) || null
          : cData.lessons[entry.slug] || null;
      }

      const titleBase = lesson?.title || entry.title || entry.slug;
      const descBase = String(lesson?.excerpt || entry.excerpt || `${titleBase} — structured clinical nursing & midwifery study notes referenced to WHO and Uganda Clinical Guidelines 2023.`).slice(0, 280);

      // Extract first figure in the lesson for og:image & register lesson figures in image sitemap
      let leadImage = cData?.thumbnail ? toAbsUrl(cData.thumbnail) : DEFAULT_IMG;
      if (Array.isArray(lesson?.sections)) {
        for (const sec of lesson.sections) {
          for (const b of sec?.blocks || []) {
            if (b?.type === "figure" && b.src) {
              const absFig = toAbsUrl(b.src);
              if (leadImage === DEFAULT_IMG || leadImage.includes("/udemy/")) {
                leadImage = absFig;
              }
              addPageImage(canonical, absFig, b.alt || titleBase, b.caption || descBase);
            }
          }
        }
      }

      const sectionsHtml = Array.isArray(lesson?.sections) && lesson.sections.length > 0
        ? renderLessonSectionsHtml(lesson.sections)
        : `<p>${esc(descBase)}</p>`;

      const refsList = lesson?.references?.length ? lesson.references : cData?.references || [];
      const refsHtml = refsList
        .slice(0, 8)
        .map((r) => `<li>${esc(typeof r === "string" ? r : r.citation || r.title || "")}</li>`)
        .filter((x) => x !== "<li></li>")
        .join("");

      const siblings = (byCategory.get(entry.category || "Clinical Study") || [])
        .filter((s) => s.slug !== entry.slug)
        .slice(0, 6);
      const relatedHtml = siblings.length
        ? `<section><h2>Related ${esc(entry.category || "Nursing")} Study Topics</h2><div class="related">${siblings
            .map((s) => `<a href="/topics/${esc(s.slug)}">${esc(s.title)}</a>`)
            .join("")}</div></section>`
        : "";

      const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Nurse Study Topics", item: `${SITE_URL}/topics` },
              { "@type": "ListItem", position: 3, name: titleBase, item: canonical }
            ]
          },
          {
            "@type": "MedicalWebPage",
            name: titleBase,
            headline: titleBase,
            description: descBase,
            specialty: entry.category || "Nursing",
            inLanguage: "en-UG",
            image: leadImage,
            isPartOf: entry.courseSlug
              ? {
                  "@type": "Course",
                  name: entry.courseTitle || "Nursing Course",
                  url: `${SITE_URL}/course/${entry.courseSlug}`
                }
              : undefined,
            publisher: { "@type": "EducationalOrganization", name: "Nursing Uganda", sameAs: SITE_URL },
            url: canonical
          }
        ]
      };

      const topicHtml = buildHtml({
        title: `${titleBase} | Nursing Study Notes | Nursing Uganda`,
        description: descBase,
        canonicalUrl: canonical,
        imageUrl: leadImage,
        jsonLd,
        keywords: `${titleBase}, ${entry.category || "nursing"} notes, ${entry.programmeLabel || "nursing"} revision, Uganda Clinical Guidelines 2023, WHO nursing protocols, NCLEX review`,
        bodyHtml: `
          <header class="hero">
            <div class="wrap" style="padding:0">
              <div class="eyebrow">${esc(entry.category || "Clinical Study")} &middot; ${esc(entry.programmeLabel || "Nursing & Midwifery")} &middot; ${entry.readMinutes || 15} min read</div>
              <h1>${esc(titleBase)}</h1>
              <p>${esc(descBase)}</p>
              ${
                entry.courseSlug
                  ? `<a class="btn" href="/course/${esc(entry.courseSlug)}">Part of: ${esc(entry.courseTitle || "View Full Course")}</a>`
                  : ""
              }
              <a class="btn btn-alt" href="/quizzes">Take Free Nursing Topic Quizzes</a>
            </div>
          </header>
          <main class="wrap">
            <article>
              ${sectionsHtml}
            </article>
            ${
              refsHtml
                ? `<section class="refs"><h3>Clinical Guidelines &amp; Textbook References</h3><ol>${refsHtml}</ol></section>`
                : ""
            }
            ${relatedHtml}
            ${HUB_FOOTER_LINKS}
          </main>`
      });

      const outPath = path.join(ROOT, "seo", "topics", entry.slug, "index.html");
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, topicHtml);
      topicPagesCount += 1;
    }
  }

  // 6. Populate curated Medical Atlas & 146 OSCE Instruments into sitemap-images.xml
  const medImagesPath = path.join(DATA_DIR, "medical-images.json");
  if (fs.existsSync(medImagesPath)) {
    const raw = JSON.parse(fs.readFileSync(medImagesPath, "utf8"));
    const items = Array.isArray(raw) ? raw : raw.images || [];
    for (const img of items) {
      const src = img.file || img.src;
      if (!src) continue;
      addPageImage(
        `${SITE_URL}/medical-images`,
        src,
        img.title || img.alt || "Clinical Medical Illustration",
        img.summary || img.clinicalPearl || img.alt || ""
      );
    }
  }

  const wvPlatesPath = path.join(DATA_DIR, "wikiversity-plates.json");
  if (fs.existsSync(wvPlatesPath)) {
    const wvRaw = JSON.parse(fs.readFileSync(wvPlatesPath, "utf8"));
    const wvItems = Array.isArray(wvRaw) ? wvRaw : wvRaw.plates || wvRaw.images || [];
    for (const p of wvItems) {
      const src = p.src || p.file;
      if (!src) continue;
      addPageImage(
        `${SITE_URL}/medical-images`,
        src,
        p.title || p.alt || "Blausen Medical Anatomy Illustration",
        p.caption || p.summary || p.alt || ""
      );
    }
  }

  let instrumentPagesCount = 0;
  const instrumentsPath = path.join(DATA_DIR, "medical-instruments.json");
  if (fs.existsSync(instrumentsPath)) {
    const instRaw = JSON.parse(fs.readFileSync(instrumentsPath, "utf8"));
    const allInst = (instRaw.categories || []).flatMap((cat) => cat.items || []);
    for (const it of allInst) {
      if (!it.slug) continue;
      const canonical = `${SITE_URL}/instruments/${it.slug}`;
      urls.push({ loc: canonical, priority: "0.75" });

      const absInstImg = it.image ? toAbsUrl(it.image) : DEFAULT_IMG;
      if (it.image) {
        addPageImage(
          `${SITE_URL}/instruments`,
          it.image,
          `${it.name} — ${it.category || "Medical & Surgical Instrument"}`,
          `${it.use || ""} Sterilization: ${it.sterilization || ""}`.trim()
        );
        addPageImage(
          canonical,
          it.image,
          `${it.name} — OSCE Instrument Plate`,
          `${it.use || ""} Sterilization: ${it.sterilization || ""}`.trim()
        );
      }

      const relatedInst = allInst
        .filter((other) => other.category === it.category && other.slug !== it.slug)
        .slice(0, 6);
      const relatedInstHtml = relatedInst.length
        ? `<section><h2>Related ${esc(it.category || "OSCE")} Instruments</h2><div class="related">${relatedInst
            .map((r) => `<a href="/instruments/${esc(r.slug)}">${esc(r.name)}</a>`)
            .join("")}</div></section>`
        : "";

      const instJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "OSCE Instrument Atlas", item: `${SITE_URL}/instruments` },
              { "@type": "ListItem", position: 3, name: it.name, item: canonical }
            ]
          },
          {
            "@type": "MedicalWebPage",
            name: `${it.name} — Clinical Use, Sterilization & OSCE Guide`,
            description: it.use || it.name,
            image: absInstImg,
            inLanguage: "en-UG",
            publisher: { "@type": "EducationalOrganization", name: "Nursing Uganda", sameAs: SITE_URL },
            url: canonical
          }
        ]
      };

      const instHtml = buildHtml({
        title: `${it.name} — Clinical Use, Sterilization & OSCE Guide | Nursing Uganda`,
        description: `${it.use || ""} Sterilization & IPC: ${it.sterilization || "UNMC/WHO IPC standards"}.`.trim().slice(0, 280),
        canonicalUrl: canonical,
        imageUrl: absInstImg,
        jsonLd: instJsonLd,
        keywords: `${it.name}, ${it.name} uses, ${it.name} sterilization, ${it.category || "OSCE"} instruments, UNMEB OSCE practical guide`,
        bodyHtml: `
          <header class="hero">
            <div class="wrap" style="padding:0">
              <div class="eyebrow">UNMEB OSCE Instrument Atlas &middot; ${esc(it.category || "Clinical Equipment")}</div>
              <h1>${esc(it.name)}</h1>
              <p>${esc(it.use || "")}</p>
              <a class="btn" href="/instruments/${esc(it.slug)}">Open Interactive OSCE Inspector</a>
              <a class="btn btn-alt" href="/instruments">Browse All 146 Instruments</a>
            </div>
          </header>
          <main class="wrap">
            ${it.image ? `<figure><img src="/${esc(String(it.image).replace(/^\//, ""))}" alt="${esc(it.imageAlt || it.name)}" /><figcaption>${esc(it.name)} &mdash; ${esc(it.category || "")}</figcaption></figure>` : ""}
            <dl class="facts">
              <div><dt>Clinical Category</dt><dd>${esc(it.category || "Clinical Equipment")}</dd></div>
              <div><dt>Sterilization / IPC</dt><dd>${esc(it.sterilization || "WHO / UNMC IPC Standards")}</dd></div>
            </dl>
            <h2>Clinical Use &amp; Indications</h2>
            <p>${esc(it.use || "")}</p>
            <h2>Pre-Procedure Setup &amp; Preparation</h2>
            <p>${esc(it.preparation || "")}</p>
            <h2>Patient Safety Watchpoint</h2>
            <p>${esc(it.safety || "")}</p>
            ${
              Array.isArray(it.examPoints) && it.examPoints.length
                ? `<h2>UNMEB OSCE Practical Checklist</h2><ol>${it.examPoints.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ol>`
                : ""
            }
            ${relatedInstHtml}
            ${HUB_FOOTER_LINKS}
          </main>`
      });

      const instOutPath = path.join(ROOT, "seo", "instruments", it.slug, "index.html");
      fs.mkdirSync(path.dirname(instOutPath), { recursive: true });
      fs.writeFileSync(instOutPath, instHtml);
      instrumentPagesCount += 1;
    }
  }

  // 7. Pre-render all 109 UNMEB & UHPAB Past Papers (/seo/mock-exams/<id>/index.html)
  let paperPagesCount = 0;
  const papersPath = path.join(DATA_DIR, "unmeb-essay-papers.json");
  if (fs.existsSync(papersPath)) {
    const papersJson = JSON.parse(fs.readFileSync(papersPath, "utf8"));
    const papers = papersJson.papers || [];
    const toLookup = (bank) =>
      Array.isArray(bank)
        ? new Map(bank.filter((x) => x?.id).map((x) => [x.id, x]))
        : new Map(Object.entries(bank || {}));
    const mcqMap = toLookup(papersJson.mcqBank);
    const essayMap = toLookup(papersJson.essayBank);

    for (const p of papers) {
      if (!p?.id) continue;
      const canonical = `${SITE_URL}/mock-exams/${p.id}`;
      urls.push({ loc: canonical, priority: "0.8" });

      const sampleMcqs = (p.mcqIds || [])
        .map((id) => mcqMap.get(id))
        .filter(Boolean)
        .slice(0, 5);
      const sampleEssays = (p.essayIds || [])
        .map((id) => essayMap.get(id))
        .filter(Boolean)
        .slice(0, 4);

      const relatedPapers = papers
        .filter((other) => other.id !== p.id && (other.subject === p.subject || other.programmeLabel === p.programmeLabel))
        .slice(0, 6);
      const relatedPapersHtml = relatedPapers.length
        ? `<section><h2>Related UNMEB &amp; UHPAB Past Papers</h2><div class="related">${relatedPapers
            .map((rp) => `<a href="/mock-exams/${esc(rp.id)}">${esc(rp.title)}</a>`)
            .join("")}</div></section>`
        : "";

      const paperJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "UNMEB Past Papers", item: `${SITE_URL}/mock-exams` },
              { "@type": "ListItem", position: 3, name: p.title, item: canonical }
            ]
          },
          {
            "@type": "LearningResource",
            name: p.title,
            description: p.desc || p.title,
            educationalLevel: p.programmeLabel || "Nursing & Midwifery",
            learningResourceType: "Past Examination Paper",
            inLanguage: "en-UG",
            provider: { "@type": "EducationalOrganization", name: "Nursing Uganda", sameAs: SITE_URL },
            url: canonical
          }
        ]
      };

      const paperHtml = buildHtml({
        title: `${p.title} | UNMEB & UHPAB Past Paper PDF | Nursing Uganda`,
        description: `${p.programmeLabel || "Nursing & Midwifery"} · ${p.duration || 120} min · ${p.totalMarks || 50} marks. ${p.desc || ""}`.trim().slice(0, 280),
        canonicalUrl: canonical,
        jsonLd: paperJsonLd,
        keywords: `${p.title}, ${p.paperCode || ""}, ${p.subject || ""}, UNMEB past papers PDF, UHPAB past papers with answers, ${p.programmeLabel || ""}`,
        heroBg: "#0F2942",
        rail: "#1E3A5F",
        ink: "#0F2942",
        bodyHtml: `
          <header class="hero">
            <div class="wrap" style="padding:0">
              <div class="eyebrow">${esc(p.paperCode || "PAST PAPER")} &middot; ${esc(p.seriesTag || "UNMEB / UHPAB Series")} &middot; ${esc(p.programmeLabel || "")}</div>
              <h1>${esc(p.title)}</h1>
              <p>${esc(p.desc || "")}</p>
              <a class="btn" href="/mock-exams/${esc(p.id)}">Open Interactive Paper &amp; PDF</a>
              <a class="btn btn-alt" href="/mock-exams">Browse All 109 Past Papers</a>
            </div>
          </header>
          <main class="wrap">
            <dl class="facts">
              <div><dt>Paper Code</dt><dd>${esc(p.paperCode || "N/A")}</dd></div>
              <div><dt>Subject</dt><dd>${esc(p.subject || "Nursing & Midwifery")}</dd></div>
              <div><dt>Duration &amp; Marks</dt><dd>${p.duration || 120} minutes &middot; ${p.totalMarks || 50} Marks</dd></div>
              <div><dt>Access</dt><dd>${p.isFreeSample ? "Free Sample Paper" : "Exam Pass ($4.99) / All-Access"}</dd></div>
            </dl>
            ${
              sampleMcqs.length
                ? `<h2>Section A: Sample Objective Questions</h2><ol>${sampleMcqs
                    .map((m) => `<li>${esc(m.prompt || m.question || "")}</li>`)
                    .join("")}</ol>`
                : ""
            }
            ${
              sampleEssays.length
                ? `<h2>Sections B &amp; C: Essay &amp; Clinical Scenario Prompts</h2><ol>${sampleEssays
                    .map((e) => `<li><strong>${esc(e.section || "Essay")}:</strong> ${esc(e.prompt || e.question || "")}</li>`)
                    .join("")}</ol>`
                : ""
            }
            ${relatedPapersHtml}
            ${HUB_FOOTER_LINKS}
          </main>`
      });

      const paperOutPath = path.join(ROOT, "seo", "mock-exams", p.id, "index.html");
      fs.mkdirSync(path.dirname(paperOutPath), { recursive: true });
      fs.writeFileSync(paperOutPath, paperHtml);
      paperPagesCount += 1;
    }
  }

  // 8. Pre-render all 1,079 Medical Dictionary Terms (/seo/dictionary/<slug>/index.html)
  let dictionaryPagesCount = 0;
  const dictPath = path.join(DATA_DIR, "dictionary.json");
  if (fs.existsSync(dictPath)) {
    const dictJson = JSON.parse(fs.readFileSync(dictPath, "utf8"));
    const terms = dictJson.terms || [];
    const byDictCat = new Map();
    for (const t of terms) {
      const cat = t.category || "General";
      if (!byDictCat.has(cat)) byDictCat.set(cat, []);
      byDictCat.get(cat).push(t);
    }

    for (const t of terms) {
      const tSlug = t.slug || t.id;
      if (!tSlug) continue;
      const canonical = `${SITE_URL}/dictionary/${tSlug}`;
      urls.push({ loc: canonical, priority: "0.7" });

      const descText = `${t.simpleDefinition || t.definition || t.term} ${t.clinicalContext || ""}`.trim().slice(0, 280);
      const relatedTerms = (byDictCat.get(t.category || "General") || [])
        .filter((other) => (other.slug || other.id) !== tSlug)
        .slice(0, 6);
      const relatedTermsHtml = relatedTerms.length
        ? `<section><h2>Related ${esc(t.category || "Medical")} Terms</h2><div class="related">${relatedTerms
            .map((rt) => `<a href="/dictionary/${esc(rt.slug || rt.id)}">${esc(rt.term)}</a>`)
            .join("")}</div></section>`
        : "";

      const dictJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Medical Dictionary", item: `${SITE_URL}/dictionary` },
              { "@type": "ListItem", position: 3, name: t.term, item: canonical }
            ]
          },
          {
            "@type": "DefinedTerm",
            name: t.term,
            description: t.definition || t.simpleDefinition || t.term,
            inDefinedTermSet: `${SITE_URL}/dictionary`,
            url: canonical
          }
        ]
      };

      const dictHtml = buildHtml({
        title: `${t.term} — Medical Definition & Nursing Priority | Nursing Uganda`,
        description: descText,
        canonicalUrl: canonical,
        jsonLd: dictJsonLd,
        keywords: `${t.term}, ${t.term} meaning, ${t.term} nursing definition, ${t.category || ""} terminology, ${t.bodySystem || ""} medical dictionary`,
        bodyHtml: `
          <header class="hero">
            <div class="wrap" style="padding:0">
              <div class="eyebrow">A–Z Medical Dictionary &middot; ${esc(t.category || "Clinical")} &middot; ${esc(t.bodySystem || "General")}</div>
              <h1>${esc(t.term)}</h1>
              ${t.pronunciation ? `<p><em>/${esc(t.pronunciation)}/</em></p>` : ""}
              <p>${esc(t.simpleDefinition || t.definition || "")}</p>
              <a class="btn" href="/dictionary/${esc(tSlug)}">View in Medical Dictionary</a>
              <a class="btn btn-alt" href="/dictionary">Browse All 1,079 Medical Terms</a>
            </div>
          </header>
          <main class="wrap">
            <dl class="facts">
              <div><dt>Clinical Category</dt><dd>${esc(t.category || "Clinical")}</dd></div>
              <div><dt>Body System</dt><dd>${esc(t.bodySystem || "General")}</dd></div>
              ${t.partOfSpeech ? `<div><dt>Part of Speech</dt><dd>${esc(t.partOfSpeech)}</dd></div>` : ""}
              ${t.difficulty ? `<div><dt>Study Level</dt><dd>${esc(t.difficulty)}</dd></div>` : ""}
            </dl>
            <h2>Clinical Definition</h2>
            <p>${esc(t.definition || t.simpleDefinition || "")}</p>
            ${t.clinicalContext ? `<h2>Nursing &amp; UNMEB Priority</h2><p>${esc(t.clinicalContext)}</p>` : ""}
            ${t.mnemonics ? `<h2>Memory Aid / Mnemonic</h2><p>${esc(t.mnemonics)}</p>` : ""}
            ${relatedTermsHtml}
            ${HUB_FOOTER_LINKS}
          </main>`
      });

      const dictOutPath = path.join(ROOT, "seo", "dictionary", tSlug, "index.html");
      fs.mkdirSync(path.dirname(dictOutPath), { recursive: true });
      fs.writeFileSync(dictOutPath, dictHtml);
      dictionaryPagesCount += 1;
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

  // Build sitemap-images.xml
  let totalImageEntries = 0;
  const imageUrlBlocks = [];
  for (const [pageUrl, imgs] of pageImagesMap.entries()) {
    if (!imgs.length) continue;
    totalImageEntries += imgs.length;
    const imgTags = imgs
      .map(
        (im) => `    <image:image>
      <image:loc>${esc(im.loc)}</image:loc>${
        im.title ? `\n      <image:title>${esc(im.title)}</image:title>` : ""
      }${im.caption ? `\n      <image:caption>${esc(im.caption)}</image:caption>` : ""}
    </image:image>`
      )
      .join("\n");
    imageUrlBlocks.push(`  <url>\n    <loc>${esc(pageUrl)}</loc>\n${imgTags}\n  </url>`);
  }

  const sitemapImagesXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${imageUrlBlocks.join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, "sitemap-images.xml"), sitemapImagesXml);

  console.log(
    `Generated ${catalog.courses.length} course pages, ${ebooks.length} eBook pages, ${topicPagesCount} topic pages, ${instrumentPagesCount} instrument pages, ${paperPagesCount} past paper pages, ${dictionaryPagesCount} dictionary pages, sitemap.xml (${urls.length} URLs), and sitemap-images.xml (${totalImageEntries} image tags across ${imageUrlBlocks.length} pages).`
  );
}

main();
