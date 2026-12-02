#!/usr/bin/env node
/**
 * Deterministic Clinical QA & Leakage Auditor for assets/data/country-notes/<country>/*.json
 */

import fs from "node:fs";
import path from "node:path";
import { COUNTRY_BLUEPRINTS } from "./country_blueprints.js";

const NOTES_DIR = path.join(process.cwd(), "assets", "data", "country-notes");

let totalFiles = 0;
let passedFiles = 0;
const failures = [];

for (const [countryKey, bp] of Object.entries(COUNTRY_BLUEPRINTS)) {
  const dir = path.join(NOTES_DIR, countryKey);
  if (!fs.existsSync(dir)) {
    failures.push({ countryKey, file: "(missing dir)", errors: ["Country directory missing"] });
    continue;
  }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  for (const f of files) {
    totalFiles++;
    const full = path.join(dir, f);
    const errors = [];
    let data;
    try {
      data = JSON.parse(fs.readFileSync(full, "utf8"));
    } catch (e) {
      failures.push({ countryKey, file: f, errors: [`Invalid JSON: ${e.message}`] });
      continue;
    }

    if (!data.slug || !data.title || !data.excerpt) errors.push("Missing slug/title/excerpt");
    if (data.countryKey !== countryKey) errors.push(`countryKey mismatch: ${data.countryKey}`);
    if (!Array.isArray(data.sections) || data.sections.length < 4) errors.push(`Too few sections (${data.sections?.length || 0})`);
    if (!Array.isArray(data.references) || data.references.length < 2) errors.push(`Too few references (${data.references?.length || 0})`);

    let bodyText = "";
    for (const s of data.sections || []) {
      if (/\*/.test(s.title || "")) errors.push(`Star in section title: ${s.title}`);
      if (!Array.isArray(s.blocks) || s.blocks.length === 0) errors.push(`Empty section blocks: ${s.title}`);
      for (const b of s.blocks || []) {
        const t = String(b.text || "");
        bodyText += " " + t;
        if ((t.match(/\*\*/g) || []).length % 2 === 1) errors.push(`Unmatched ** in block under "${s.title}"`);
        if (/&(lt|gt|amp|nbsp|quot);/i.test(t)) errors.push(`HTML entity in block under "${s.title}"`);
        if (/\(\d{4}\).*?(Wolters|Lippincott|Elsevier|Saunders|Mosby|Jaypee)/i.test(t) && b.type === "bullet") {
          errors.push(`Leaked bibliography bullet under "${s.title}"`);
        }
        if (Array.isArray(b.rows)) {
          for (const r of b.rows) {
            if (Array.isArray(r)) bodyText += " " + r.join(" ");
          }
        }
      }
    }

    const words = bodyText.trim().split(/\s+/).filter(Boolean).length;
    if (words < 280) errors.push(`Article too thin (${words} words)`);

    for (const pat of bp.forbiddenPatterns || []) {
      if (pat.test(bodyText)) {
        errors.push(`Forbidden term/drug leak matched ${pat.toString()}`);
      }
    }

    if (errors.length === 0) {
      passedFiles++;
    } else {
      failures.push({ countryKey, file: f, words, errors });
    }
  }
}

console.log(JSON.stringify({ totalFiles, passedFiles, failedCount: failures.length, failures }, null, 2));
if (failures.length > 0 || totalFiles === 0) process.exit(1);
