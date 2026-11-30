#!/usr/bin/env node
/**
 * Build labelled contact sheets for reviewing the imported Wikiversity plates.
 *
 * The exclusion list in assets/data/wikiversity-excluded.txt is keyed by plate
 * id, but an id is useless unless you can see which picture it belongs to --
 * and the thing you are reviewing for (foreign-language labels baked into the
 * artwork) is only visible by eye. So every tile is captioned with its id,
 * ready to paste into the exclusion file.
 *
 * Plates already excluded are dimmed and marked, so re-running after an edit
 * shows you what you have already dealt with.
 *
 *   node scripts/review_wikiversity_sheets.js
 *
 * Sheets land in review-sheets/ (gitignored).
 */

const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const IMAGE_DIR = path.join(process.cwd(), "assets", "images", "wikiversity");
const EXCLUDE_FILE = path.join(process.cwd(), "assets", "data", "wikiversity-excluded.txt");
const OUT_DIR = path.join(process.cwd(), "review-sheets");

const COLS = 8;
const ROWS = 5;
const PER_SHEET = COLS * ROWS;
const IMG = 230;      // picture box
const LABEL = 34;     // caption strip under each picture
const CELL_W = IMG;
const CELL_H = IMG + LABEL;

function loadExclusions() {
  if (!fs.existsSync(EXCLUDE_FILE)) return new Set();
  return new Set(
    fs.readFileSync(EXCLUDE_FILE, "utf8")
      .split(/\r?\n/)
      .map((l) => l.split("#")[0].trim())
      .filter(Boolean)
  );
}

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c])
  );
}

/** Caption strip: the plate id, plus an EXCLUDED marker when applicable. */
function captionSvg(id, isExcluded) {
  // Trim from the left so the distinctive tail of a long id stays visible.
  const text = id.length > 30 ? "…" + id.slice(-29) : id;
  const fg = isExcluded ? "#b91c1c" : "#0f172a";
  const bg = isExcluded ? "#fee2e2" : "#f1f5f9";
  return Buffer.from(
    `<svg width="${CELL_W}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg">
       <rect width="100%" height="100%" fill="${bg}"/>
       <text x="4" y="13" font-family="monospace" font-size="10" fill="${fg}">${escapeXml(text)}</text>
       ${isExcluded ? `<text x="4" y="27" font-family="sans-serif" font-size="10" font-weight="bold" fill="#b91c1c">EXCLUDED</text>` : ""}
     </svg>`
  );
}

async function main() {
  if (!fs.existsSync(IMAGE_DIR)) {
    console.error(`No images at ${IMAGE_DIR} -- run fetch_wikiversity_plates.js first.`);
    process.exit(1);
  }
  const excluded = loadExclusions();
  const files = fs.readdirSync(IMAGE_DIR).filter((f) => f.endsWith(".webp")).sort();
  if (!files.length) {
    console.error("No .webp files to review.");
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const sheets = Math.ceil(files.length / PER_SHEET);

  for (let s = 0; s < sheets; s++) {
    const batch = files.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
    const tiles = [];

    for (let i = 0; i < batch.length; i++) {
      const id = batch[i].replace(/\.webp$/, "");
      const isExcluded = excluded.has(id);
      const left = (i % COLS) * CELL_W;
      const top = Math.floor(i / COLS) * CELL_H;

      let pic = sharp(path.join(IMAGE_DIR, batch[i]))
        .resize(IMG - 8, IMG - 8, { fit: "contain", background: "#ffffff" })
        .flatten({ background: "#ffffff" });
      // Wash out anything already excluded so the eye skips it on a re-review.
      if (isExcluded) pic = pic.modulate({ saturation: 0.15, brightness: 1.12 });

      tiles.push({ input: await pic.toBuffer(), left: left + 4, top: top + 4 });
      tiles.push({ input: captionSvg(id, isExcluded), left, top: top + IMG });
    }

    const out = path.join(OUT_DIR, `sheet-${String(s + 1).padStart(2, "0")}.jpg`);
    await sharp({
      create: {
        width: COLS * CELL_W,
        height: Math.ceil(batch.length / COLS) * CELL_H,
        channels: 3,
        background: "#ffffff"
      }
    })
      .composite(tiles)
      .jpeg({ quality: 88 })
      .toFile(out);

    console.log(`  sheet ${s + 1}/${sheets} -> ${path.relative(process.cwd(), out)} (${batch.length} plates)`);
  }

  console.log(`\n${files.length} plates across ${sheets} sheets.`);
  console.log(`Already excluded: ${excluded.size}`);
  console.log(`\nTo exclude a plate, copy its id into ${path.relative(process.cwd(), EXCLUDE_FILE)},`);
  console.log(`then re-run: node scripts/fetch_wikiversity_plates.js`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
