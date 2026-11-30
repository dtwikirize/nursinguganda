#!/usr/bin/env node
/**
 * Builds the slug -> original source PDF mapping for the 79 imported textbooks.
 * The 8 in-house generated eBooks have no source PDF and are skipped on purpose.
 * Writes scratch mapping JSON to stdout / assets/data/ebook-originals.map.json
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const SRC_ROOT = path.join(ROOT, "extracted");

const slugify = (s) =>
  s.replace(/\.pdf$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const originals = [];
for (const cat of fs.readdirSync(SRC_ROOT)) {
  const dir = path.join(SRC_ROOT, cat);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!file.toLowerCase().endsWith(".pdf")) continue;
    const abs = path.join(dir, file);
    originals.push({
      categoryDir: cat,
      file,
      rel: path.relative(ROOT, abs).split(path.sep).join("/"),
      slug: "book-" + slugify(file),
      bytes: fs.statSync(abs).size
    });
  }
}

const ebooks = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/ebooks.json"), "utf8")).ebooks;
const imported = ebooks.filter((b) => b.slug.startsWith("book-"));

const bySlug = new Map();
for (const o of originals) {
  // Prefer the largest file when two category folders ship the same basename.
  const prev = bySlug.get(o.slug);
  if (!prev || o.bytes > prev.bytes) bySlug.set(o.slug, o);
}

const mapping = [];
const unresolved = [];
for (const book of imported) {
  let hit = bySlug.get(book.slug);
  if (!hit) {
    // Slugs in ebooks.json are truncated to 76 chars; match on that prefix.
    const candidates = [...bySlug.keys()].filter((k) => k.startsWith(book.slug) || book.slug.startsWith(k));
    candidates.sort((a, b) => b.length - a.length);
    if (candidates.length) hit = bySlug.get(candidates[0]);
  }
  if (!hit) { unresolved.push(book.slug); continue; }
  mapping.push({
    slug: book.slug,
    title: book.title,
    category: book.category,
    source: hit.rel,
    sourceBytes: hit.bytes,
    statedPages: book.estimatedPages || null
  });
}

const out = { generatedFrom: "extracted/", total: mapping.length, unresolved, mapping };
fs.writeFileSync(path.join(ROOT, "assets/data/ebook-originals.map.json"), JSON.stringify(out, null, 2));
const totalMb = mapping.reduce((a, b) => a + b.sourceBytes, 0) / 1048576;
console.log(`mapped ${mapping.length}/${imported.length} imported books, unresolved: ${unresolved.length}`);
console.log(`source payload: ${totalMb.toFixed(0)} MB`);
if (unresolved.length) console.log("UNRESOLVED:\n  " + unresolved.join("\n  "));
