#!/usr/bin/env node
/**
 * Prepares grounded source-book + baseline clinical packets per curriculum slug
 * in assets/data/country-notes/_packets.json so country authoring agents pull
 * authentic citations and textbook excerpts from assets/data/books/.
 */

import fs from "node:fs";
import path from "node:path";
import { COUNTRY_CURRICULA } from "../src/data/countryCurricula.js";
import { loadBooksIndex, retrieveBookPassagesForTopic, loadBaselineTopic } from "./build_country_source_index.js";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "assets", "data", "country-notes");

const books = loadBooksIndex();
const byCountry = {};
const uniqueSlugs = new Set();

for (const [hubSlug, cur] of Object.entries(COUNTRY_CURRICULA)) {
  if (hubSlug === "uganda-unmc-uhpab") continue;
  const slugs = new Set();
  for (const c of cur.courses || []) if (c.sampleTopicSlug) slugs.add(c.sampleTopicSlug);
  for (const m of cur.modules || []) for (const s of m.topicSlugs || []) slugs.add(s);
  byCountry[hubSlug] = [...slugs];
  for (const s of slugs) uniqueSlugs.add(s);
}

const packets = {};
for (const slug of [...uniqueSlugs].sort()) {
  const base = loadBaselineTopic(slug);
  const passages = retrieveBookPassagesForTopic(books, slug, 3, 4);
  const sectionDigest = (base?.lesson?.sections || [])
    .filter((s) => !/nursing uganda|learning outcomes/i.test(s.title || ""))
    .slice(0, 7)
    .map((s) => ({
      title: s.title,
      points: (s.blocks || [])
        .slice(0, 4)
        .map((b) => String(b.text || "").slice(0, 320))
        .filter(Boolean)
    }));

  packets[slug] = {
    slug,
    category: base?.entry?.category || "Clinical Nursing",
    baselineTitle: base?.lesson?.title || base?.entry?.title || slug,
    baselineSummary: base?.lesson?.excerpt || base?.entry?.excerpt || "",
    baselineVisualDomain: base?.lesson?.visualDomain || "foundations",
    coreFacts: sectionDigest,
    bookSources: passages
  };
}

const outFile = "C:/Users/USER/.gemini/antigravity/brain/326f92b6-686f-48cc-804e-e310262cc948/scratch/_source_packets.json";
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ byCountry, packets }, null, 2) + "\n", "utf8");
console.log(`Prepared source packets for ${Object.keys(packets).length} unique topic slugs across 7 countries -> ${outFile}`);
