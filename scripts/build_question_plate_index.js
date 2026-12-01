#!/usr/bin/env node
/**
 * Generates a lightweight, high-precision side index of Wikiversity/Blausen
 * plates for question-rationale matching (assets/data/wikiversity-question-index.json).
 *
 * Design constraints (per STATUS.md / IMAGE-SOURCES.md):
 *  - Keep generic terms (anatomy, system, normal, types, view, disease, etc.)
 *    excluded as standalone keywords so precision beats coverage.
 *  - Never emit clinicalPearl text for imported plates.
 *  - Preserve full attribution metadata (author, license, licenseUrl, source,
 *    sourceUrl, collectionUrl, modified) so QuestionRationalePlate renders
 *    PlateAttribution automatically.
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "assets", "data", "wikiversity-plates.json");
const OUT_PATH = path.join(ROOT, "assets", "data", "wikiversity-question-index.json");

// Generic / ambiguous terms that must NOT stand alone as keywords
const GENERIC_EXCLUDE = new Set([
  "delivery", "gland", "glands", "glucose", "mitral", "prolapse", "valve",
  "valves", "closure", "coil", "duct", "ducts", "adult", "infant", "neonatal",
  "action", "alcohol", "birth", "bleeding", "burn", "cancer", "cough", "depression",
  "drink", "drop", "drops", "edema", "exercise", "fever", "finger", "flap",
  "food", "fracture", "glove", "gloves", "gown", "grade", "growth", "hair",
  "heat", "height", "hold", "home", "hospital", "hour", "house", "index",
  "joint", "leader", "liquid", "lung", "mask", "massage", "meter", "month",
  "nail", "needle", "nose", "nutrition", "old", "pad", "position", "potential",
  "pregnant", "pregnancy", "press", "pull", "push", "rash", "room", "rule",
  "rupture", "salt", "scale", "score", "shape", "shift", "shock", "sit",
  "sleep", "solid", "stand", "start", "step", "stop", "stress", "sugar",
  "supine", "table", "tape", "team", "throat", "time", "toe", "tumor",
  "ulcer", "unit", "walking", "ward", "warm", "wash", "week", "weight",
  "woman", "wrap", "year", "young",
  "about", "acid", "acute", "adult", "after", "anatomy", "and", "anterior",
  "area", "areas", "arm", "artery", "arteries", "assessment", "back", "bag",
  "base", "basic", "between", "blausen", "blood", "body", "bone", "bones",
  "bottom", "brain", "care", "cause", "causes", "cell", "cells", "center",
  "child", "children", "chronic", "clinical", "common", "complete", "condition",
  "conditions", "control", "cross", "cycle", "deep", "definition", "diagram",
  "disease", "diseases", "disorder", "disorders", "distal", "dose", "drain",
  "drainage", "drug", "drugs", "during", "ear", "early", "effects", "empty",
  "exam", "examination", "external", "eye", "eyes", "female", "first", "five",
  "fluid", "fluids", "for", "form", "forms", "four", "from", "front", "full",
  "function", "functions", "general", "guide", "hand", "head", "health",
  "heart", "high", "history", "human", "illustration", "illustrations",
  "image", "infant", "infection", "infections", "inflammation", "inner",
  "internal", "into", "introduction", "key", "large", "lateral", "layer",
  "layers", "left", "leg", "levels", "life", "line", "lines", "location",
  "long", "look", "low", "lower", "major", "male", "management", "medial",
  "medical", "membrane", "minor", "mouth", "muscle", "muscles", "neck",
  "nerve", "nerves", "normal", "note", "notes", "one", "open", "oral",
  "organ", "organs", "other", "outer", "overview", "own", "pain", "part",
  "parts", "patient", "patients", "person", "physiology", "plain", "posterior",
  "practice", "pressure", "primary", "procedure", "procedures", "process",
  "proximal", "rate", "region", "regions", "related", "removal", "response",
  "right", "risk", "role", "roles", "route", "safe", "safety", "scan",
  "secondary", "section", "sections", "severe", "short", "side", "sign",
  "signs", "simple", "single", "site", "sites", "size", "skin", "small",
  "stage", "stages", "standard", "structure", "structures", "study", "summary",
  "superior", "surface", "surgery", "surgical", "symptom", "symptoms",
  "syndrome", "system", "systems", "take", "taking", "terms", "test", "that",
  "the", "their", "them", "these", "this", "three", "tissue", "tissues",
  "title", "top", "tract", "transport", "treatment", "tube", "two", "type",
  "types", "upper", "urine", "used", "using", "vein", "veins", "vessel",
  "vessels", "view", "views", "wall", "walls", "water", "what", "when",
  "which", "with", "within", "without", "your"
]);

const ALLOWED_SHORT_ACRONYMS = new Set([
  "cpr", "ecg", "ekg", "copd", "gerd", "hiv", "uti", "dvt", "bph", "iud",
  "mri", "tb", "acl", "mcl", "pcos", "peep", "picc", "tbi", "tia"
]);

function normalizeTitle(title) {
  return String(title || "")
    .replace(/\bBlausen\b/gi, "")
    .replace(/\bWithout Title\b/gi, "")
    .replace(/\bIllustration\b/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildKeywords(rawTitle) {
  const clean = normalizeTitle(rawTitle).toLowerCase();
  const phrase = clean.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const keywords = [];
  const seen = new Set();

  const addKw = (k) => {
    const t = k.trim();
    if (!t || seen.has(t)) return;
    seen.add(t);
    keywords.push(t);
  };

  // 1. Full cleaned title as an exact phrase (if meaningful >= 5 chars and not just generic words)
  const phraseWords = phrase.split(/\s+/).filter(Boolean);
  if (phrase.length >= 5 && phraseWords.some((w) => !GENERIC_EXCLUDE.has(w))) {
    addKw(phrase);
  }

  // 2. Specific standalone words (either >= 5 chars and not generic, or known short medical acronyms)
  for (const w of phraseWords) {
    if (GENERIC_EXCLUDE.has(w)) continue;
    if (ALLOWED_SHORT_ACRONYMS.has(w) || w.length >= 5) {
      addKw(w);
    }
  }

  return keywords;
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const entries = [];

  for (const img of manifest.images || []) {
    const cleanTitle = normalizeTitle(img.title) || img.title;
    const words = cleanTitle.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
    const keywords = buildKeywords(img.title);
    if (keywords.length === 0) continue;
    entries.push({
      id: img.id,
      file: img.file,
      title: cleanTitle,
      wordCount: words.length,
      keywords,
      author: img.author,
      license: img.license,
      licenseUrl: img.licenseUrl,
      source: img.source,
      sourceUrl: img.sourceUrl,
      collectionUrl: img.collectionUrl,
      modified: img.modified
    });
  }

  const payload = {
    generatedAtUtc: new Date().toISOString(),
    count: entries.length,
    plates: entries
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload));
  console.log(JSON.stringify({
    outPath: OUT_PATH,
    count: entries.length,
    bytes: fs.statSync(OUT_PATH).size
  }, null, 2));
}

main();
