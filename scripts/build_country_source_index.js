#!/usr/bin/env node
/**
 * Builds a clean country-usable excerpt & book reference pack from the 79 local
 * books in assets/data/books/ plus existing canonical topic baselines so authoring
 * agents ground every country note in real source textbooks without hallucinating.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BOOKS_DIR = path.join(ROOT, "assets", "data", "books");
const COURSES_DIR = path.join(ROOT, "assets", "data", "courses");
const INDEX_FILE = path.join(ROOT, "assets", "data", "canonical-lessons-index.json");

const TOPIC_KEYWORDS = {
  "dosage-calculations": ["dosage", "calculation", "drip rate", "infusion", "mg/kg", "dilut", "milligram", "microgram"],
  "fluid-and-electrolyte-imbalance": ["fluid", "electrolyte", "sodium", "potassium", "calcium", "dehydration", "hyponatremia", "hyperkalemia"],
  "infection-prevention-and-control": ["infection", "aseptic", "sterilization", "hand hygiene", "ppe", "isolation", "autoclave", "nosocomial"],
  "taking-vital-signs-or-observations": ["vital signs", "temperature", "pulse", "respiration", "blood pressure", "oxygen saturation", "early warning"],
  "surgical-shock": ["shock", "hypovolemic", "septic", "anaphylactic", "cardiogenic", "hemorrhage", "perfusion", "lactate"],
  "instilling-medication": ["medication", "administration", "ear drops", "eye drops", "ophthalmic", "otic", "rights of medication", "parenteral"],
  "ethics-in-research": ["ethics", "consent", "autonomy", "beneficence", "confidentiality", "accountability", "research"],
  "communication-in-palliative-care": ["palliative", "end of life", "hospice", "grief", "communication", "breaking bad news", "pain"],
  "leadership-introduction": ["leadership", "management", "delegation", "team", "supervision", "quality improvement", "governance"],
  "nursing-process": ["nursing process", "assessment", "diagnosis", "planning", "implementation", "evaluation", "care plan"],
  "first-aid": ["first aid", "triage", "airway", "cpr", "bleeding", "choking", "fracture", "burn"],
  "tuberculosis": ["tuberculosis", "mycobacterium", "sputum", "isoniazid", "rifampicin", "dots", "airborne isolation"],
  "terms-used-in-anatomy-and-physiology": ["anatomical position", "anterior", "posterior", "homeostasis", "physiology", "plane", "cavity"],
  "certificate-in-nursing-medical-nursing-ll-and-pharmacology-ll-diabetes-mellitus": ["diabetes", "insulin", "glucose", "hypoglycemia", "ketoacidosis", "hba1c", "metformin"],
  "certificate-in-nursing-medical-nursing-i-and-pharmacology-i-hypertension": ["hypertension", "blood pressure", "antihypertensive", "ace inhibitor", "amlodipine", "target organ"],
  "certificate-in-midwifery-midwifery-i-and-pharmacology-i-1-8-labour": ["labour", "labor", "partograph", "uterine contractions", "cervical dilation", "oxytocin", "delivery"]
};

function tokenizeTopic(slug) {
  if (TOPIC_KEYWORDS[slug]) return TOPIC_KEYWORDS[slug];
  return slug
    .split("-")
    .filter((w) => w.length > 3 && !["certificate", "nursing", "midwifery", "medical", "pharmacology"].includes(w));
}

export function loadBooksIndex() {
  const files = fs.readdirSync(BOOKS_DIR).filter((f) => f.endsWith(".json")).sort();
  return files.map((file) => {
    const raw = JSON.parse(fs.readFileSync(path.join(BOOKS_DIR, file), "utf8"));
    return { file, title: raw.title || file, category: raw.category || "", references: raw.references || [], chapters: raw.chapters || [] };
  });
}

export function retrieveBookPassagesForTopic(books, topicSlug, maxBooks = 3, maxPassages = 4) {
  const keywords = tokenizeTopic(topicSlug);
  const scoredChapters = [];

  for (const b of books) {
    for (const ch of b.chapters) {
      const chText = [
        ch.title || "",
        ch.excerpt || "",
        ...(ch.sections || []).flatMap((s) => [
          s.title || "",
          ...(s.blocks || []).slice(0, 6).map((blk) => blk.text || "")
        ])
      ]
        .join(" ")
        .toLowerCase();

      let score = 0;
      for (const kw of keywords) {
        if (chText.includes(kw)) score += kw.length > 6 ? 3 : 2;
      }
      if (score >= 4) {
        const cleanBlocks = [];
        for (const s of ch.sections || []) {
          for (const blk of s.blocks || []) {
            const t = String(blk.text || "").trim();
            if (t.length >= 60 && t.length <= 650 && !/contributors|table of contents|isbn/i.test(t)) {
              cleanBlocks.push(t);
            }
            if (cleanBlocks.length >= 3) break;
          }
          if (cleanBlocks.length >= 3) break;
        }
        if (cleanBlocks.length > 0) {
          scoredChapters.push({
            bookTitle: b.title,
            bookFile: b.file,
            chapterTitle: ch.title || "Chapter Notes",
            score,
            excerpts: cleanBlocks,
            bookRef: b.references?.[0] || null
          });
        }
      }
    }
  }

  scoredChapters.sort((a, b) => b.score - a.score);
  const seenBooks = new Set();
  const picked = [];
  for (const item of scoredChapters) {
    if (seenBooks.has(item.bookFile) && seenBooks.size < maxBooks) continue;
    seenBooks.add(item.bookFile);
    picked.push(item);
    if (picked.length >= maxPassages) break;
  }
  return picked;
}

export function loadBaselineTopic(topicSlug) {
  const idx = JSON.parse(fs.readFileSync(INDEX_FILE, "utf8"));
  const entry = idx.find((t) => t.slug === topicSlug);
  if (!entry) return null;
  const courseFile = path.join(COURSES_DIR, `${entry.courseSlug}.json`);
  if (!fs.existsSync(courseFile)) return { entry, lesson: null };
  const course = JSON.parse(fs.readFileSync(courseFile, "utf8"));
  const lesson = Array.isArray(course.lessons)
    ? course.lessons.find((l) => l.slug === topicSlug) || null
    : course.lessons?.[topicSlug] || null;
  return { entry, lesson };
}

if (process.argv[1] && process.argv[1].endsWith("build_country_source_index.js")) {
  const books = loadBooksIndex();
  const slug = process.argv[2] || "dosage-calculations";
  const passages = retrieveBookPassagesForTopic(books, slug);
  console.log(`Loaded ${books.length} books. Top passages for "${slug}":`);
  console.log(JSON.stringify(passages, null, 2));
}
