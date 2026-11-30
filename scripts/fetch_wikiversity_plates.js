#!/usr/bin/env node
/**
 * Pull the Blausen Medical gallery (published on Wikiversity as part of the
 * WikiJournal of Medicine, hosted on Wikimedia Commons) into the local atlas.
 *
 * Every file is CC BY 3.0 or similar, which permits commercial redistribution
 * through notes and paid courses -- but only with attribution. So the licence,
 * author and source URL are carried into the manifest for each image and are
 * required to be rendered wherever the image appears. Anything whose licence
 * we cannot positively identify as free is skipped rather than guessed at.
 *
 *   node scripts/fetch_wikiversity_plates.js --limit 20      # sample run
 *   node scripts/fetch_wikiversity_plates.js --dry-run       # manifest only
 *   node scripts/fetch_wikiversity_plates.js                 # full ~1041
 */

const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const API = "https://commons.wikimedia.org/w/api.php";

// Wikimedia requires a descriptive User-Agent with contact details. Requests
// without one are throttled or refused outright.
const USER_AGENT =
  "NursingUgandaAtlasBot/1.0 (https://nursinguganda.com; dtwikirize.ug@gmail.com) node-fetch";

const SOURCE_CATEGORIES = [
  "Category:Images from Blausen Medical Communications with labels in English",
  "Category:Images from Blausen Medical Communications (Language-neutral)"
];

// The gallery page on Wikiversity that this set is published under. Used as the
// human-facing "collection" link in the attribution line.
const COLLECTION_URL =
  "https://en.wikiversity.org/wiki/WikiJournal_of_Medicine/Medical_gallery_of_Blausen_Medical_2014";

const OUT_IMAGE_DIR = path.join(process.cwd(), "assets", "images", "wikiversity");
const OUT_MANIFEST = path.join(process.cwd(), "assets", "data", "wikiversity-plates.json");

// Hand-maintained review list: plate ids that must not reach the atlas, e.g.
// because the illustration carries non-English labels. Category metadata cannot
// tell us that -- the text is inside the image -- so it is a human judgement.
const EXCLUDE_FILE = path.join(process.cwd(), "assets", "data", "wikiversity-excluded.txt");

function loadExclusions() {
  if (!fs.existsSync(EXCLUDE_FILE)) return new Set();
  return new Set(
    fs
      .readFileSync(EXCLUDE_FILE, "utf8")
      .split(/\r?\n/)
      .map((line) => line.split("#")[0].trim())
      .filter(Boolean)
  );
}

// Only these licences are redistributable on a commercial site with attribution.
// Anything else (non-commercial, no-derivatives, fair use) is dropped.
const ALLOWED_LICENCE = /^(cc-by-\d|cc-by-sa-\d|cc0|cc-pd|pd-|public domain)/i;

// Parallel downloads. Wikimedia rate-limits bulk image fetches hard: at 5 the
// vast majority of requests came back 429. Two is a sustainable rate, and
// downloadImage() still backs off and retries when it is told to.
const CONCURRENCY = 2;

const MAX_WIDTH = 1400;
const WEBP_QUALITY = 82;

// Maps a plate onto one of the atlas's existing 17 categories. First match wins,
// so the more specific patterns are listed before the broad ones.
const CATEGORY_RULES = [
  [/pregnan|obstetric|midwif|uter|placenta|fetal|fetus|embryo|cervix|breastfeed|lactat|ovar|menstrual|childbirth|caesar/i, "Reproductive & Midwifery"],
  [/newborn|neonat|infant|paediatr|pediatr|child|kawasaki|croup/i, "Paediatrics & Child Health"],
  [/heart|cardiac|cardio|aorta|aortic|artery|arterial|vein|venous|blood|anemia|anaemia|atrial|ventric|coronary|ecg|ekg|hypertens|atheroscler/i, "Cardiovascular & Blood"],
  [/lung|pulmon|respir|asthma|bronch|pneumon|renal|kidney|nephr|dialysis|urinar|bladder/i, "Respiratory & Renal"],
  [/brain|neuro|nerve|spinal|cerebr|stroke|seizure|epilep|meningit|parkinson|alzheim|cranial/i, "Neurology & Clinical Neurosurgery"],
  [/bone|skelet|muscle|muscul|joint|fracture|arthrit|tendon|ligament|spine|vertebr/i, "Musculoskeletal & Neuro"],
  [/stomach|intestin|bowel|colon|liver|hepat|gallbladder|pancrea|digest|gastro|thyroid|endocrine|diabet|adrenal|pituitar|eye|ear|retina|cochlea|vision|hearing/i, "Digestive, Endocrine & Senses"],
  [/hiv|aids|immun|lymph|spleen|allerg|vaccin|antibod/i, "Immunology, HIV & Lymphatic System"],
  [/bacteri|virus|viral|fungal|parasit|malaria|tubercul|infect|sti |syphilis|gonorrh|hygien|sanitat/i, "Microbiology, STI & WASH"],
  [/depress|anxiet|psychiatr|mental|schizophren|bipolar|addict|substance/i, "Mental Health & Psychiatry"],
  [/drug|medicat|pharmac|dose|dosage|injection|infusion|syringe|insulin/i, "Pharmacology & Medications"],
  [/cancer|tumor|tumour|carcinom|melanom|lymphom|leukem|leukaem|biopsy|patholog|surgery|surgical|catheter|wound|ulcer|burn/i, "Medical-Surgical & Pathology"],
  [/cell|tissue|organel|dna|chromosom|mitochondr|membrane|molecul|anatomy|organ system/i, "Foundations & Cellular"]
];
const DEFAULT_CATEGORY = "Clinical Conditions & Nursing";

function categorise(title) {
  for (const [re, cat] of CATEGORY_RULES) if (re.test(title)) return cat;
  return DEFAULT_CATEGORY;
}

/** "File:Blausen 0001 AbdominalAorticAneurysm 01.png" -> "Abdominal Aortic Aneurysm" */
function readableTitle(fileTitle) {
  let s = fileTitle.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "");
  s = s.replace(/^Blausen[\s_]+\d+[\s_]*/i, "");
  s = s.replace(/[\s_]+\d{1,3}$/, "");
  s = s.replace(/[_]+/g, " ");
  // Split CamelCase / acronym boundaries into words.
  s = s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  return s || fileTitle.replace(/^File:/, "");
}

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function stripHtml(s) {
  return String(s || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function api(params) {
  const url = `${API}?${new URLSearchParams({ ...params, format: "json" })}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.ok) return res.json();
    // 429 / 5xx: back off and retry rather than hammering the API.
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  throw new Error(`Commons API failed after retries: ${url}`);
}

/** Walk a category, yielding imageinfo for every file in it. */
async function* categoryFiles(category) {
  let cont;
  do {
    const data = await api({
      action: "query",
      generator: "categorymembers",
      gcmtitle: category,
      gcmtype: "file",
      gcmlimit: "200",
      prop: "imageinfo",
      iiprop: "url|size|extmetadata",
      ...(cont ? { gcmcontinue: cont } : {})
    });
    const pages = data?.query?.pages || {};
    for (const page of Object.values(pages)) yield page;
    cont = data?.continue?.gcmcontinue;
  } while (cont);
}

function licenceOf(page) {
  const em = page?.imageinfo?.[0]?.extmetadata || {};
  const short = stripHtml(em.LicenseShortName?.value);
  const code = stripHtml(em.License?.value);
  const terms = stripHtml(em.UsageTerms?.value);
  const artist = stripHtml(em.Artist?.value) || "Blausen Medical Communications";
  const restrictions = stripHtml(em.Restrictions?.value);
  return { short, code, terms, artist, restrictions };
}

/**
 * Fetch one image, backing off when rate-limited.
 *
 * Commons answers bulk image requests with 429 far more readily than it does
 * API queries, and a dropped 429 silently loses the file -- so this honours
 * Retry-After when offered and falls back to exponential backoff when not.
 */
async function downloadImage(url) {
  let delay = 2000;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    const retryAfter = Number(res.headers.get("retry-after"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : delay;
    await new Promise((r) => setTimeout(r, wait));
    delay = Math.min(delay * 2, 30000);
  }
  throw new Error("rate limited after retries");
}

function licenceUrlFor(code) {
  const m = /^cc-by(-sa)?-(\d(?:\.\d)?)/i.exec(code || "");
  if (m) return `https://creativecommons.org/licenses/by${m[1] ? "-sa" : ""}/${m[2]}/`;
  if (/^cc0/i.test(code || "")) return "https://creativecommons.org/publicdomain/zero/1.0/";
  return "";
}

/**
 * Resolve filename collisions.
 *
 * Stripping the "Blausen NNNN" prefix and the trailing view number makes titles
 * readable but can map two Commons files onto one slug. Two distinct cases hide
 * in there, and they want opposite treatment:
 *
 *  - Format variants: the same artwork uploaded as both .png and .jpg. Keep one
 *    (PNG, which is what these line drawings were authored as).
 *  - Variant views: "..._01" and "..._02" are different illustrations of the
 *    same subject. Keep both, but give them distinct ids -- otherwise they
 *    collide on disk, the second overwrites the first, and the gallery renders
 *    duplicate React keys.
 */
function dedupePlanned(planned, stats) {
  const sorted = [...planned].sort((a, b) => a.pageTitle.localeCompare(b.pageTitle));

  const byBase = new Map();
  for (const job of sorted) {
    const name = job.pageTitle.replace(/^File:/, "");
    const ext = (name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
    const base = name.replace(/\.[a-z0-9]+$/i, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const prev = byBase.get(base);
    if (!prev) {
      byBase.set(base, { job, ext });
      continue;
    }
    stats.variants++;
    if (ext === "png" && prev.ext !== "png") byBase.set(base, { job, ext });
  }

  const kept = [...byBase.values()].map((v) => v.job);

  // Suffix until the id is genuinely free. A plain counter is not enough:
  // Commons really does hold "Cochlear_Implant_(2).png", which slugs to
  // wv-cochlear-implant-2 and collides with the suffix we would mint for the
  // second "Cochlear_Implant.png".
  const taken = new Set();
  for (const job of kept) {
    const baseId = job.entry.id;
    if (!taken.has(baseId)) {
      taken.add(baseId);
      continue;
    }
    let n = 2;
    while (taken.has(`${baseId}-${n}`)) n++;
    const id = `${baseId}-${n}`;
    taken.add(id);
    stats.renamed++;
    job.entry.id = id;
    job.entry.file = `/assets/images/wikiversity/${id}.webp`;
    job.outPath = path.join(OUT_IMAGE_DIR, `${id}.webp`);
  }
  return kept;
}

async function main() {
  const args = process.argv.slice(2);
  const limit = Number((args.find((a) => a.startsWith("--limit=")) || "").split("=")[1]) ||
    (args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : 0);
  const dryRun = args.includes("--dry-run");

  fs.mkdirSync(OUT_IMAGE_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUT_MANIFEST), { recursive: true });

  const excluded = loadExclusions();
  const skipped = { licence: 0, restricted: 0, failed: 0, excluded: 0, variants: 0, renamed: 0 };
  let seen = 0;

  // Pass 1 -- walk the categories and build the records. Metadata only, so this
  // is just API paging and completes in seconds.
  const planned = [];
  for (const category of SOURCE_CATEGORIES) {
    for await (const page of categoryFiles(category)) {
      if (limit && planned.length >= limit) break;
      seen++;
      const info = page?.imageinfo?.[0];
      if (!info?.url) { skipped.failed++; continue; }

      const lic = licenceOf(page);
      if (!ALLOWED_LICENCE.test(lic.code) && !ALLOWED_LICENCE.test(lic.short)) {
        skipped.licence++;
        continue;
      }
      if (lic.restrictions) { skipped.restricted++; continue; }

      const title = readableTitle(page.title);
      const slug = slugify(title) || slugify(page.title);
      const outName = `wv-${slug}.webp`;

      // Reviewed out by hand. Checked before downloading so a rejected plate
      // costs nothing on a fresh run, though its file may already exist from an
      // earlier one -- that is fine, it simply stops being referenced.
      if (excluded.has(`wv-${slug}`)) {
        skipped.excluded++;
        continue;
      }

      planned.push({
        downloadUrl: info.url,
        outPath: path.join(OUT_IMAGE_DIR, outName),
        pageTitle: page.title,
        entry: {
          id: `wv-${slug}`,
          title,
          category: categorise(title),
          file: `/assets/images/wikiversity/${outName}`,
          alt: title,
          summary: stripHtml(info?.extmetadata?.ImageDescription?.value).slice(0, 400) || title,
          structures: [],
          clinicalPearl: "",
          relatedTopics: [],
          // Attribution block -- required by CC BY, must be rendered with the image.
          source: "Wikiversity / WikiJournal of Medicine",
          sourceUrl: info.descriptionurl || COLLECTION_URL,
          collectionUrl: COLLECTION_URL,
          author: lic.artist,
          license: lic.short || lic.code,
          licenseUrl: licenceUrlFor(lic.code),
          modified: "Resized and converted to WebP for web delivery."
        }
      });
    }
    if (limit && planned.length >= limit) break;
  }
  const jobs = dedupePlanned(planned, skipped);
  console.log(`Planned ${jobs.length} plates (${skipped.variants} format variants dropped, ${skipped.renamed} ids disambiguated). Downloading…`);

  // Pass 2 -- fetch and convert. A small worker pool: enough to not take hours,
  // modest enough to stay a polite client of a donated-bandwidth service.
  const entries = [];
  let done = 0;
  const queue = jobs.slice();

  async function worker() {
    for (;;) {
      const job = queue.shift();
      if (!job) return;
      if (!dryRun && !fs.existsSync(job.outPath)) {
        try {
          const buf = await downloadImage(job.downloadUrl);
          await sharp(buf)
            .resize({ width: MAX_WIDTH, withoutEnlargement: true })
            .webp({ quality: WEBP_QUALITY })
            .toFile(job.outPath);
        } catch (err) {
          console.warn(`  ! ${job.pageTitle}: ${err.message}`);
          skipped.failed++;
          continue;
        }
      }
      entries.push(job.entry);
      if (++done % 50 === 0) console.log(`  … ${done}/${jobs.length}`);
    }
  }

  await Promise.all(Array.from({ length: dryRun ? 1 : CONCURRENCY }, worker));
  entries.sort((a, b) => a.id.localeCompare(b.id));

  const manifest = {
    title: "Wikiversity / Blausen Medical Plates",
    description:
      "Clinical illustrations from the Medical gallery of Blausen Medical 2014, published in the WikiJournal of Medicine on Wikiversity. Redistributed under CC BY with attribution.",
    source: "Wikiversity",
    sourceUrl: COLLECTION_URL,
    updatedAt: new Date().toISOString().slice(0, 10),
    categories: [...new Set(entries.map((e) => e.category))].sort(),
    images: entries
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  // Prune images the manifest no longer references -- plates excluded during
  // review, and leftovers from an earlier naming scheme. Without this the repo
  // would carry megabytes it never serves. Skipped on partial runs, where
  // "unreferenced" would wrongly include everything not in the --limit slice.
  if (!dryRun && !limit) {
    let pruned = 0;
    const referenced = new Set(entries.map((e) => path.basename(e.file)));
    for (const file of fs.readdirSync(OUT_IMAGE_DIR)) {
      if (!file.endsWith(".webp") || referenced.has(file)) continue;
      fs.unlinkSync(path.join(OUT_IMAGE_DIR, file));
      pruned++;
    }
    if (pruned) console.log(`Pruned   : ${pruned} unreferenced image(s)`);
  }

  console.log(`\nScanned ${seen} files across ${SOURCE_CATEGORIES.length} categories.`);
  console.log(`Imported : ${entries.length}`);
  console.log(`Skipped  : ${skipped.licence} unfree licence, ${skipped.restricted} restricted, ${skipped.excluded} excluded by review, ${skipped.failed} failed`);
  console.log(`Manifest : ${path.relative(process.cwd(), OUT_MANIFEST)}`);
  if (dryRun) console.log("(dry run -- no images written)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
