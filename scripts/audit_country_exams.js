#!/usr/bin/env node
/**
 * Deterministic Exam QA Auditor for assets/data/country-exams/<country>.json
 */

import fs from "node:fs";
import path from "node:path";
import { COUNTRY_BLUEPRINTS } from "./country_blueprints.js";

const DIR = path.join(process.cwd(), "assets", "data", "country-exams");
const failures = [];
let totalPapers = 0;
let totalMcqs = 0;

for (const [countryKey, bp] of Object.entries(COUNTRY_BLUEPRINTS)) {
  const file = path.join(DIR, `${countryKey}.json`);
  if (!fs.existsSync(file)) {
    failures.push({ countryKey, error: "Missing exam file" });
    continue;
  }
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const errs = [];
  if (data.countryKey !== countryKey) errs.push(`countryKey mismatch: ${data.countryKey}`);
  if (!Array.isArray(data.papers) || data.papers.length < 2) errs.push("Fewer than 2 papers");
  if (!Array.isArray(data.references) || data.references.length < 2) errs.push("Missing references");

  let text = `${data.overview || ""} `;
  for (const p of data.papers || []) {
    totalPapers++;
    if (!Array.isArray(p.mcqs) || p.mcqs.length < 8) errs.push(`Paper ${p.id} has < 8 MCQs`);
    for (const q of p.mcqs || []) {
      totalMcqs++;
      text += ` ${q.prompt} ${(q.options || []).join(" ")} ${q.rationale || ""}`;
      if (!Array.isArray(q.options) || q.options.length !== 4) errs.push(`${p.id}/${q.id} != 4 options`);
      if (typeof q.answerIndex !== "number" || q.answerIndex < 0 || q.answerIndex > 3) errs.push(`${p.id}/${q.id} invalid answerIndex`);
      if (!q.rationale || q.rationale.length < 25) errs.push(`${p.id}/${q.id} thin rationale`);
    }
    for (const sp of p.structuredPrompts || []) {
      text += ` ${sp.prompt} ${(sp.rubricPoints || []).join(" ")}`;
    }
  }

  for (const pat of bp.forbiddenPatterns || []) {
    if (pat.test(text)) errs.push(`Forbidden cross-country leak: ${pat.toString()}`);
  }
  if (/&(lt|gt|amp|nbsp|quot);/i.test(text)) errs.push("Contains raw HTML entities");
  if (errs.length > 0) failures.push({ countryKey, errs });
}

console.log(JSON.stringify({ totalPapers, totalMcqs, failedCount: failures.length, failures }, null, 2));
if (failures.length > 0 || totalPapers === 0) process.exit(1);
