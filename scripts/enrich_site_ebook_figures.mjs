import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EBOOKS_PATH = path.join(ROOT, "assets", "data", "ebooks.json");
const IMAGES_PATH = path.join(ROOT, "assets", "data", "medical-images.json");

const ebooksRaw = JSON.parse(fs.readFileSync(EBOOKS_PATH, "utf8"));
const ebooksList = Array.isArray(ebooksRaw) ? ebooksRaw : ebooksRaw.books || ebooksRaw.ebooks || [];

const imagesRaw = JSON.parse(fs.readFileSync(IMAGES_PATH, "utf8"));
const plates = (Array.isArray(imagesRaw) ? imagesRaw : imagesRaw.images || []).filter(
  (p) => p && (p.file || p.src)
);

const STOP = new Set([
  "the", "and", "for", "with", "from", "into", "that", "this", "notes", "guide",
  "lecture", "module", "unit", "general", "principles", "introduction", "nursing",
  "care", "system", "uganda", "high", "yield", "study", "ebook", "handbook", "pocket"
]);

function tokenize(str = "") {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

function scorePlate(plate, chTitle, bookCategory, bookTitle) {
  const hay = `${plate.title || ""} ${plate.category || ""} ${plate.summary || ""} ${(plate.structures || []).join(" ")}`.toLowerCase();
  let score = 0;
  for (const kw of tokenize(chTitle)) {
    if ((plate.title || "").toLowerCase().includes(kw)) score += 8;
    else if (hay.includes(kw)) score += 3;
  }
  for (const kw of tokenize(bookCategory)) {
    if ((plate.category || "").toLowerCase().includes(kw)) score += 4;
    else if (hay.includes(kw)) score += 1.5;
  }
  for (const kw of tokenize(bookTitle)) {
    if (hay.includes(kw)) score += 1;
  }
  return score;
}

let updatedBooks = 0;
let addedFigures = 0;

for (const book of ebooksList) {
  if (book.importedFromInfoBooks) continue;
  const usedFiles = new Set();
  const bookFigures = [];

  for (const ch of book.chapters || []) {
    const sections = ch.sections || [];
    if (sections.length === 0) continue;

    // Remove any previously auto-enriched figure so script is idempotent
    for (const sec of sections) {
      if (Array.isArray(sec.blocks)) {
        sec.blocks = sec.blocks.filter((b) => !b.autoEnrichedFigure);
      }
    }

    const ranked = plates
      .filter((p) => !usedFiles.has(p.file || p.src))
      .map((p) => ({ plate: p, score: scorePlate(p, ch.title, book.category, book.title) }))
      .sort((a, b) => b.score - a.score);

    const best = ranked[0]?.plate;
    if (!best) continue;

    const src = best.file || best.src;
    usedFiles.add(src);
    const caption = best.summary ? `${best.title} — ${best.summary}` : best.title;

    const figBlock = {
      type: "figure",
      src,
      alt: best.alt || best.title,
      caption,
      autoEnrichedFigure: true
    };

    const targetSec = sections[0];
    targetSec.blocks = Array.isArray(targetSec.blocks) ? targetSec.blocks : [];
    // Insert right after the first paragraph if one exists, otherwise at index 0
    const insertAt = targetSec.blocks.length > 0 ? 1 : 0;
    targetSec.blocks.splice(insertAt, 0, figBlock);
    addedFigures++;

    if (bookFigures.length < 4) {
      bookFigures.push({ src, caption: best.title });
    }
  }

  book.figures = bookFigures;
  updatedBooks++;
}

fs.writeFileSync(EBOOKS_PATH, JSON.stringify(ebooksRaw, null, 2), "utf8");
console.log(`Enriched ${updatedBooks} custom site books with ${addedFigures} chapter clinical figures.`);
