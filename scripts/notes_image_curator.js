#!/usr/bin/env node
/**
 * Curates, validates, inserts, and audits Wikiversity/Blausen plate figures
 * inside lesson sections across assets/data/courses/*.json.
 *
 * Usage:
 *   node scripts/notes_image_curator.js --prepare --out <dir>
 *   node scripts/notes_image_curator.js --apply <assignments.json|dir> [--dry-run]
 *   node scripts/notes_image_curator.js --audit
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const COURSES_DIR = path.join(ROOT, "assets", "data", "courses");
const BOOKS_DIR = path.join(ROOT, "assets", "data", "books");
const NCLEX_COURSE_PATH = path.join(ROOT, "assets", "data", "nclex-rn-course.json");
const WIKIVERSITY_MANIFEST = path.join(ROOT, "assets", "data", "wikiversity-plates.json");

const STOPWORDS = new Set([
  "about", "acute", "after", "anatomy", "and", "are", "assessment", "basic",
  "basics", "between", "body", "care", "causes", "clinical", "common", "concept",
  "concepts", "condition", "conditions", "course", "definition", "diagnosis",
  "diagram", "diagrams", "disease", "diseases", "disorder", "disorders", "during",
  "effects", "etiology", "evaluation", "exam", "features", "first", "following",
  "for", "form", "forms", "from", "function", "functions", "general", "guide",
  "health", "history", "human", "illustration", "illustrations", "importance",
  "including", "infection", "infections", "into", "introduction", "key", "levels",
  "management", "medical", "midwifery", "nursing", "normal", "notes", "nursing",
  "other", "overview", "pathophysiology", "patient", "patients", "physiology",
  "plain", "practice", "prevention", "principles", "priority", "priorities",
  "procedure", "procedures", "process", "role", "roles", "section", "signs",
  "stages", "structure", "structures", "study", "summary", "symptoms", "syndrome",
  "system", "systems", "teaching", "terms", "that", "their", "them", "these",
  "this", "tissue", "tissues", "treatment", "type", "types", "uganda", "understanding",
  "unit", "used", "using", "view", "what", "when", "which", "with", "within"
]);

const BOILERPLATE_SECTION_RE =
  /^(references?|learning outcomes?|nursing uganda clinical lens|assessment guide|nursing priorities,?\s*rationales?\s*(and|&)\s*outcomes?|patient teaching\s*(and|&)\s*revision check|clinical safety|unmeb\b.*|revision\s*(questions?|check)|summary|key\s*takeaways?)$/i;

function parseArgs(argv) {
  const args = { mode: null, out: null, target: null, dryRun: false, maxPerLesson: 0 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--prepare") args.mode = "prepare";
    else if (a === "--prepare-extra") args.mode = "prepare-extra";
    else if (a === "--apply") {
      args.mode = "apply";
      args.target = argv[++i];
    } else if (a === "--apply-extra") {
      args.mode = "apply-extra";
      args.target = argv[++i];
    } else if (a === "--audit") args.mode = "audit";
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--max-per-lesson") args.maxPerLesson = Number(argv[++i]) || 0;
  }
  return args;
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function stemLight(word) {
  if (word.length > 5 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function normalizePhrase(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function loadWikiversityPlates() {
  const data = JSON.parse(fs.readFileSync(WIKIVERSITY_MANIFEST, "utf8"));
  return (data.images || []).map((img) => {
    const titlePhrase = normalizePhrase(img.title);
    const titleTokens = [...new Set(tokenize(img.title).map(stemLight))];
    const summaryTokens = [...new Set(tokenize(img.summary).map(stemLight))];
    return {
      ...img,
      _titlePhrase: titlePhrase,
      _titleTokens: new Set(titleTokens),
      _summaryTokens: new Set(summaryTokens)
    };
  });
}

function scorePlateForSection(plate, secTitleNorm, secTitleTokens, secBodyTokens, lessonTitleNorm, lessonTokens) {
  let score = 0;

  // Exact full plate title match in section title or lesson title
  if (plate._titlePhrase.length >= 5) {
    const paddedSec = ` ${secTitleNorm} `;
    const paddedLesson = ` ${lessonTitleNorm} `;
    if (paddedSec.includes(` ${plate._titlePhrase} `)) score += 28;
    else if (paddedLesson.includes(` ${plate._titlePhrase} `)) score += 10;
  }

  let titleOverlap = 0;
  for (const tok of plate._titleTokens) {
    if (secTitleTokens.has(tok)) {
      score += 9;
      titleOverlap++;
    } else if (secBodyTokens.has(tok)) {
      score += 4;
    } else if (lessonTokens.has(tok)) {
      score += 2;
    }
  }

  // Require at least some meaningful overlap in the section itself
  if (titleOverlap === 0 && score < 8) return 0;

  // Bonus if majority of plate title tokens matched
  if (plate._titleTokens.size > 0 && titleOverlap / plate._titleTokens.size >= 0.6) {
    score += 8;
  }

  for (const tok of plate._summaryTokens) {
    if (secTitleTokens.has(tok)) score += 2;
    else if (secBodyTokens.has(tok)) score += 1;
  }

  return score;
}

function extractSectionText(sec) {
  const parts = [];
  for (const b of sec.blocks || []) {
    if (b?.type === "figure") continue;
    if (b?.text) parts.push(String(b.text));
    if (Array.isArray(b?.items)) parts.push(b.items.join(" "));
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function runPrepare(outDir) {
  if (!outDir) throw new Error("--out <dir> is required for --prepare");
  fs.mkdirSync(outDir, { recursive: true });

  const plates = loadWikiversityPlates();
  const courseFiles = fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith(".json")).sort();

  // Deduplicate lessons by slug while preserving primary category & course list
  const uniqueLessons = new Map();
  for (const file of courseFiles) {
    const course = JSON.parse(fs.readFileSync(path.join(COURSES_DIR, file), "utf8"));
    for (const [slug, lesson] of Object.entries(course.lessons || {})) {
      if (!uniqueLessons.has(slug)) {
        uniqueLessons.set(slug, {
          slug,
          title: lesson.title || slug,
          category: course.category || "General Nursing",
          courses: [course.title || file],
          existingImages: lesson.images || [],
          sections: lesson.sections || []
        });
      } else {
        const entry = uniqueLessons.get(slug);
        if (!entry.courses.includes(course.title || file)) {
          entry.courses.push(course.title || file);
        }
      }
    }
  }

  const packetsByCategory = new Map();
  let totalCandidateLessons = 0;
  let totalCandidateSections = 0;

  for (const lesson of uniqueLessons.values()) {
    const lessonTitleNorm = normalizePhrase(lesson.title);
    const lessonTokens = new Set(tokenize(lesson.title).map(stemLight));
    const candidateSections = [];

    (lesson.sections || []).forEach((sec, idx) => {
      const secTitle = String(sec.title || "").trim();
      if (!secTitle || BOILERPLATE_SECTION_RE.test(secTitle)) return;

      const hasFigure = (sec.blocks || []).some((b) => b?.type === "figure" && b.src);
      if (hasFigure) return;

      const bodyText = extractSectionText(sec);
      if (bodyText.length < 40) return;

      const secTitleNorm = normalizePhrase(secTitle);
      const secTitleTokens = new Set(tokenize(secTitle).map(stemLight));
      const secBodyTokens = new Set(tokenize(bodyText.slice(0, 1200)).map(stemLight));

      const scored = [];
      for (const plate of plates) {
        const s = scorePlateForSection(
          plate,
          secTitleNorm,
          secTitleTokens,
          secBodyTokens,
          lessonTitleNorm,
          lessonTokens
        );
        if (s >= 11) {
          scored.push({
            plateId: plate.id,
            title: plate.title,
            category: plate.category,
            license: plate.license,
            summary: (plate.summary || "").slice(0, 120),
            score: s
          });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      const topCandidates = scored.slice(0, 4);
      if (topCandidates.length > 0) {
        candidateSections.push({
          sectionIndex: idx,
          sectionTitle: secTitle,
          excerpt: bodyText.slice(0, 240),
          candidates: topCandidates
        });
        totalCandidateSections++;
      }
    });

    if (candidateSections.length === 0) continue;
    totalCandidateLessons++;

    const cat = lesson.category;
    if (!packetsByCategory.has(cat)) packetsByCategory.set(cat, []);
    packetsByCategory.get(cat).push({
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      category: cat,
      existingImages: lesson.existingImages,
      sections: candidateSections
    });
  }

  // Write compact plate catalog for reference
  const compactCatalog = plates.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    license: p.license,
    summary: (p.summary || "").slice(0, 180)
  }));
  fs.writeFileSync(path.join(outDir, "plates-catalog.json"), JSON.stringify(compactCatalog, null, 2));

  // Chunk packets by section budget (<= 110 sections or <= 15 lessons) so agents inspect every section thoroughly
  const manifest = [];
  for (const [cat, lessons] of packetsByCategory.entries()) {
    const base = slugify(cat);
    const chunks = [];
    let current = [];
    let currentSecs = 0;
    for (const lesson of lessons) {
      const secLen = lesson.sections.length;
      if (current.length > 0 && (current.length >= 15 || currentSecs + secLen > 110)) {
        chunks.push(current);
        current = [];
        currentSecs = 0;
      }
      current.push(lesson);
      currentSecs += secLen;
    }
    if (current.length > 0) chunks.push(current);

    for (let idx = 0; idx < chunks.length; idx++) {
      const slice = chunks[idx];
      const part = idx + 1;
      const totalParts = chunks.length;
      const filename = totalParts > 1 ? `${base}-part${part}.json` : `${base}.json`;
      fs.writeFileSync(path.join(outDir, filename), JSON.stringify(slice, null, 2));
      manifest.push({
        file: filename,
        category: cat,
        part,
        totalParts,
        lessonCount: slice.length,
        sectionCount: slice.reduce((acc, l) => acc + l.sections.length, 0)
      });
    }
  }

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify({
    totalUniqueLessons: uniqueLessons.size,
    totalCandidateLessons,
    totalCandidateSections,
    packets: manifest
  }, null, 2));

  console.log(JSON.stringify({
    outDir,
    totalUniqueLessons: uniqueLessons.size,
    totalCandidateLessons,
    totalCandidateSections,
    packetFiles: manifest.length,
    packets: manifest
  }, null, 2));
}

function collectAssignments(targetPath) {
  const stat = fs.statSync(targetPath);
  const files = stat.isDirectory()
    ? fs.readdirSync(targetPath).filter((f) => f.endsWith(".json")).map((f) => path.join(targetPath, f))
    : [targetPath];

  const items = [];
  for (const f of files) {
    const parsed = JSON.parse(fs.readFileSync(f, "utf8"));
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.assignments) ? parsed.assignments : []);
    for (const row of arr) items.push(row);
  }
  return items;
}

function runApply(targetPath, { dryRun = false, maxPerLesson = 3 }) {
  if (!targetPath) throw new Error("--apply <file|dir> is required");

  const rawManifest = JSON.parse(fs.readFileSync(WIKIVERSITY_MANIFEST, "utf8"));
  const plateById = new Map();
  for (const img of rawManifest.images || []) {
    plateById.set(img.id, img);
  }

  const assignments = collectAssignments(targetPath);
  const byLesson = new Map();
  let rejectedInvalidPlate = 0;
  let rejectedMissingFile = 0;

  for (const a of assignments) {
    if (!a || !a.lessonSlug || typeof a.sectionIndex !== "number" || !a.plateId) continue;
    const plate = plateById.get(a.plateId);
    if (!plate) {
      rejectedInvalidPlate++;
      continue;
    }
    const diskPath = path.join(ROOT, plate.file.replace(/^\//, ""));
    if (!fs.existsSync(diskPath)) {
      rejectedMissingFile++;
      continue;
    }
    if (!byLesson.has(a.lessonSlug)) byLesson.set(a.lessonSlug, []);
    byLesson.get(a.lessonSlug).push({
      sectionIndex: a.sectionIndex,
      plate,
      caption: String(a.caption || "").trim() || plate.title
    });
  }

  const courseFiles = fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith(".json")).sort();
  let touchedCourseFiles = 0;
  let updatedLessonInstances = 0;
  let insertedFigures = 0;
  let skippedDuplicates = 0;
  let skippedInvalidSections = 0;
  let skippedMaxPerLesson = 0;
  const uniqueLessonsTouched = new Set();
  const uniquePlatesUsed = new Set();

  for (const file of courseFiles) {
    const fullPath = path.join(COURSES_DIR, file);
    const course = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    let fileModified = false;

    for (const [slug, lesson] of Object.entries(course.lessons || {})) {
      const picks = byLesson.get(slug);
      if (!picks || picks.length === 0) continue;

      const sections = lesson.sections || [];
      const usedSrcs = new Set((lesson.images || []).map((s) => String(s || "").split("?")[0]));
      let existingWikiversityCount = 0;

      for (const s of sections) {
        for (const b of s.blocks || []) {
          if (b?.type === "figure" && b.src) {
            const cleanSrc = String(b.src).split("?")[0];
            usedSrcs.add(cleanSrc);
            if (cleanSrc.includes("/assets/images/wikiversity/")) {
              existingWikiversityCount++;
            }
          }
        }
      }

      let lessonModified = false;
      const seenSecIdx = new Set();

      for (const pick of picks) {
        if (maxPerLesson > 0 && existingWikiversityCount >= maxPerLesson) {
          skippedMaxPerLesson++;
          continue;
        }
        const sec = sections[pick.sectionIndex];
        if (!sec || !Array.isArray(sec.blocks) || BOILERPLATE_SECTION_RE.test(String(sec.title || "").trim())) {
          skippedInvalidSections++;
          continue;
        }
        if (seenSecIdx.has(pick.sectionIndex) || sec.blocks.some((b) => b?.type === "figure")) {
          skippedDuplicates++;
          continue;
        }
        const cleanSrc = pick.plate.file.split("?")[0];
        if (usedSrcs.has(cleanSrc)) {
          skippedDuplicates++;
          continue;
        }

        const figureBlock = {
          type: "figure",
          src: pick.plate.file,
          alt: pick.plate.alt || pick.plate.title,
          caption: pick.caption,
          attribution: {
            id: pick.plate.id,
            author: pick.plate.author,
            license: pick.plate.license,
            licenseUrl: pick.plate.licenseUrl,
            source: pick.plate.source,
            sourceUrl: pick.plate.sourceUrl,
            collectionUrl: pick.plate.collectionUrl,
            modified: pick.plate.modified
          }
        };

        // Insert right after the opening paragraph if followed by more blocks, else append at end
        if (sec.blocks.length >= 2 && sec.blocks[0]?.type !== "bullet") {
          sec.blocks.splice(1, 0, figureBlock);
        } else {
          sec.blocks.push(figureBlock);
        }

        usedSrcs.add(cleanSrc);
        seenSecIdx.add(pick.sectionIndex);
        existingWikiversityCount++;
        insertedFigures++;
        uniqueLessonsTouched.add(slug);
        uniquePlatesUsed.add(pick.plate.id);
        lessonModified = true;
      }

      if (lessonModified) {
        updatedLessonInstances++;
        fileModified = true;
      }
    }

    if (fileModified && !dryRun) {
      fs.writeFileSync(fullPath, JSON.stringify(course));
      touchedCourseFiles++;
    } else if (fileModified) {
      touchedCourseFiles++;
    }
  }

  console.log(JSON.stringify({
    dryRun,
    totalInputAssignments: assignments.length,
    rejectedInvalidPlate,
    rejectedMissingFile,
    skippedDuplicates,
    skippedInvalidSections,
    skippedMaxPerLesson,
    touchedCourseFiles,
    updatedLessonInstances,
    uniqueLessonsTouched: uniqueLessonsTouched.size,
    uniquePlatesUsed: uniquePlatesUsed.size,
    insertedFigures
  }, null, 2));
}

function runAudit() {
  const courseFiles = fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith(".json")).sort();
  let totalCoursesWithFigures = 0;
  let totalLessonInstancesWithFigures = 0;
  const uniqueLessonsWithFigures = new Set();
  const uniquePlates = new Set();
  let totalFigureBlocks = 0;
  let wikiversityFigureBlocks = 0;
  let missingFiles = 0;
  let unattributedWikiversity = 0;
  const byCategory = {};
  const byLicense = {};

  for (const file of courseFiles) {
    const course = JSON.parse(fs.readFileSync(path.join(COURSES_DIR, file), "utf8"));
    let courseHasFig = false;
    const cat = course.category || "Uncategorized";

    for (const [slug, lesson] of Object.entries(course.lessons || {})) {
      let lessonHasFig = false;
      for (const sec of lesson.sections || []) {
        for (const b of sec.blocks || []) {
          if (b?.type !== "figure" || !b.src) continue;
          totalFigureBlocks++;
          lessonHasFig = true;
          courseHasFig = true;
          const cleanSrc = String(b.src).split("?")[0];
          const diskPath = path.join(ROOT, cleanSrc.replace(/^\//, ""));
          if (!fs.existsSync(diskPath)) missingFiles++;

          if (cleanSrc.includes("/assets/images/wikiversity/")) {
            wikiversityFigureBlocks++;
            uniquePlates.add(cleanSrc);
            if (!b.attribution?.license || !b.attribution?.author || !b.attribution?.sourceUrl) {
              unattributedWikiversity++;
            } else {
              byLicense[b.attribution.license] = (byLicense[b.attribution.license] || 0) + 1;
            }
          }
        }
      }
      if (lessonHasFig) {
        totalLessonInstancesWithFigures++;
        uniqueLessonsWithFigures.add(slug);
        byCategory[cat] = (byCategory[cat] || 0) + 1;
      }
    }
    if (courseHasFig) totalCoursesWithFigures++;
  }

  console.log(JSON.stringify({
    totalCourseFiles: courseFiles.length,
    totalCoursesWithFigures,
    totalLessonInstancesWithFigures,
    uniqueLessonsWithFigures: uniqueLessonsWithFigures.size,
    uniqueWikiversityPlatesUsed: uniquePlates.size,
    totalFigureBlocks,
    wikiversityFigureBlocks,
    missingFiles,
    unattributedWikiversity,
    byCategory,
    byLicense
  }, null, 2));
}

function getUsedWikiversityIdsInCourses() {
  const used = new Set();
  for (const f of fs.readdirSync(COURSES_DIR).filter((x) => x.endsWith(".json"))) {
    const c = JSON.parse(fs.readFileSync(path.join(COURSES_DIR, f), "utf8"));
    for (const l of Object.values(c.lessons || {})) {
      for (const s of l.sections || []) {
        for (const b of s.blocks || []) {
          if (b?.type === "figure" && b.attribution?.id) {
            used.add(b.attribution.id);
          }
        }
      }
    }
  }
  return used;
}

function runPrepareExtra(outDir) {
  if (!outDir) throw new Error("--out <dir> is required for --prepare-extra");
  fs.mkdirSync(outDir, { recursive: true });

  const plates = loadWikiversityPlates();
  const alreadyUsed = getUsedWikiversityIdsInCourses();
  const units = [];

  // 1. NCLEX-RN Academy topics
  if (fs.existsSync(NCLEX_COURSE_PATH)) {
    const nclex = JSON.parse(fs.readFileSync(NCLEX_COURSE_PATH, "utf8"));
    for (const unit of nclex.units || []) {
      for (const topic of unit.topics || []) {
        units.push({
          targetType: "nclex",
          targetFile: "nclex-rn-course.json",
          unitId: unit.slug,
          lessonSlug: `nclex::${unit.slug}::${topic.slug}`,
          lessonTitle: `${unit.title} — ${topic.title}`,
          category: "NCLEX-RN Academy",
          sections: topic.sections || []
        });
      }
    }
  }

  // 2. eBook chapters
  if (fs.existsSync(BOOKS_DIR)) {
    for (const bf of fs.readdirSync(BOOKS_DIR).filter((f) => f.endsWith(".json")).sort()) {
      const book = JSON.parse(fs.readFileSync(path.join(BOOKS_DIR, bf), "utf8"));
      for (const ch of book.chapters || []) {
        units.push({
          targetType: "book",
          targetFile: bf,
          unitId: book.slug,
          lessonSlug: `book::${bf}::${ch.slug || ch.chapterNumber}`,
          lessonTitle: `${book.title} — Ch.${ch.chapterNumber}: ${ch.title}`,
          category: book.category || "eBooks",
          sections: ch.sections || []
        });
      }
    }
  }

  const candidateUnits = [];
  let totalCandidateSections = 0;

  for (const u of units) {
    const titleNorm = normalizePhrase(u.lessonTitle);
    const titleTokens = new Set(tokenize(u.lessonTitle).map(stemLight));
    const minScore = u.targetType === "nclex" ? 11 : 18;
    const candidateSections = [];

    (u.sections || []).forEach((sec, idx) => {
      const secTitle = String(sec.title || "").trim();
      if (!secTitle || BOILERPLATE_SECTION_RE.test(secTitle)) return;
      if ((sec.blocks || []).some((b) => b?.type === "figure" && b.src)) return;

      const bodyText = extractSectionText(sec);
      if (bodyText.length < 50) return;

      const secTitleNorm = normalizePhrase(secTitle);
      const secTitleTokens = new Set(tokenize(secTitle).map(stemLight));
      const secBodyTokens = new Set(tokenize(bodyText.slice(0, 1200)).map(stemLight));

      const scored = [];
      for (const plate of plates) {
        let s = scorePlateForSection(plate, secTitleNorm, secTitleTokens, secBodyTokens, titleNorm, titleTokens);
        if (s >= minScore) {
          if (!alreadyUsed.has(plate.id)) s += 6; // prioritize unused Wikiversity plates
          scored.push({
            plateId: plate.id,
            title: plate.title,
            category: plate.category,
            license: plate.license,
            unusedInCourses: !alreadyUsed.has(plate.id),
            summary: (plate.summary || "").slice(0, 110),
            score: s
          });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      const top = scored.slice(0, 3);
      if (top.length > 0) {
        candidateSections.push({
          sectionIndex: idx,
          sectionTitle: secTitle,
          excerpt: bodyText.slice(0, 220),
          candidates: top
        });
        totalCandidateSections++;
      }
    });

    if (candidateSections.length > 0) {
      candidateUnits.push({
        lessonSlug: u.lessonSlug,
        lessonTitle: u.lessonTitle,
        targetType: u.targetType,
        category: u.category,
        sections: candidateSections
      });
    }
  }

  // Chunk into <= 95 sections or <= 15 units per packet
  const manifest = [];
  const chunks = [];
  let cur = [];
  let curSecs = 0;
  for (const item of candidateUnits) {
    if (cur.length > 0 && (cur.length >= 15 || curSecs + item.sections.length > 95)) {
      chunks.push(cur);
      cur = [];
      curSecs = 0;
    }
    cur.push(item);
    curSecs += item.sections.length;
  }
  if (cur.length > 0) chunks.push(cur);

  for (let i = 0; i < chunks.length; i++) {
    const filename = `extra-part${i + 1}.json`;
    fs.writeFileSync(path.join(outDir, filename), JSON.stringify(chunks[i], null, 2));
    manifest.push({
      file: filename,
      unitCount: chunks[i].length,
      sectionCount: chunks[i].reduce((a, x) => a + x.sections.length, 0)
    });
  }

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify({
    alreadyUsedInCourses: alreadyUsed.size,
    totalCandidateUnits: candidateUnits.length,
    totalCandidateSections,
    packets: manifest
  }, null, 2));

  console.log(JSON.stringify({
    outDir,
    alreadyUsedInCourses: alreadyUsed.size,
    totalCandidateUnits: candidateUnits.length,
    totalCandidateSections,
    packetFiles: manifest.length
  }, null, 2));
}

function runApplyExtra(targetPath, { dryRun = false }) {
  if (!targetPath) throw new Error("--apply-extra <file|dir> is required");
  const rawManifest = JSON.parse(fs.readFileSync(WIKIVERSITY_MANIFEST, "utf8"));
  const plateById = new Map((rawManifest.images || []).map((img) => [img.id, img]));
  const assignments = collectAssignments(targetPath);

  const nclexPicks = new Map();
  const bookPicks = new Map();
  let rejectedInvalidPlate = 0;

  for (const a of assignments) {
    if (!a || !a.lessonSlug || typeof a.sectionIndex !== "number" || !a.plateId) continue;
    const plate = plateById.get(a.plateId);
    if (!plate || !fs.existsSync(path.join(ROOT, plate.file.replace(/^\//, "")))) {
      rejectedInvalidPlate++;
      continue;
    }
    if (a.lessonSlug.startsWith("nclex::")) {
      const [, unitSlug, topicSlug] = a.lessonSlug.split("::");
      const key = `${unitSlug}::${topicSlug}`;
      if (!nclexPicks.has(key)) nclexPicks.set(key, []);
      nclexPicks.get(key).push({ sectionIndex: a.sectionIndex, plate, caption: a.caption || plate.title });
    } else if (a.lessonSlug.startsWith("book::")) {
      const [, bf, chKey] = a.lessonSlug.split("::");
      if (!bookPicks.has(bf)) bookPicks.set(bf, new Map());
      if (!bookPicks.get(bf).has(chKey)) bookPicks.get(bf).set(chKey, []);
      bookPicks.get(bf).get(chKey).push({ sectionIndex: a.sectionIndex, plate, caption: a.caption || plate.title });
    }
  }

  let insertedNclex = 0;
  let insertedBooks = 0;
  let touchedBookFiles = 0;
  const uniquePlates = new Set();

  const insertIntoSections = (sections, picks) => {
    let added = 0;
    const usedSrcs = new Set();
    for (const s of sections || []) {
      for (const b of s.blocks || []) {
        if (b?.type === "figure" && b.src) usedSrcs.add(String(b.src).split("?")[0]);
      }
    }
    for (const pick of picks) {
      const sec = (sections || [])[pick.sectionIndex];
      if (!sec || !Array.isArray(sec.blocks)) continue;
      if (sec.blocks.some((b) => b?.type === "figure")) continue;
      const cleanSrc = pick.plate.file.split("?")[0];
      if (usedSrcs.has(cleanSrc)) continue;

      const figureBlock = {
        type: "figure",
        src: pick.plate.file,
        alt: pick.plate.alt || pick.plate.title,
        caption: String(pick.caption || "").trim() || pick.plate.title,
        attribution: {
          id: pick.plate.id,
          author: pick.plate.author,
          license: pick.plate.license,
          licenseUrl: pick.plate.licenseUrl,
          source: pick.plate.source,
          sourceUrl: pick.plate.sourceUrl,
          collectionUrl: pick.plate.collectionUrl,
          modified: pick.plate.modified
        }
      };
      if (sec.blocks.length >= 2 && sec.blocks[0]?.type !== "bullet") {
        sec.blocks.splice(1, 0, figureBlock);
      } else {
        sec.blocks.push(figureBlock);
      }
      usedSrcs.add(cleanSrc);
      uniquePlates.add(pick.plate.id);
      added++;
    }
    return added;
  };

  if (nclexPicks.size > 0 && fs.existsSync(NCLEX_COURSE_PATH)) {
    const nclex = JSON.parse(fs.readFileSync(NCLEX_COURSE_PATH, "utf8"));
    for (const unit of nclex.units || []) {
      for (const topic of unit.topics || []) {
        const picks = nclexPicks.get(`${unit.slug}::${topic.slug}`);
        if (picks) insertedNclex += insertIntoSections(topic.sections, picks);
      }
    }
    if (insertedNclex > 0 && !dryRun) {
      fs.writeFileSync(NCLEX_COURSE_PATH, JSON.stringify(nclex));
    }
  }

  for (const [bf, chMap] of bookPicks.entries()) {
    const full = path.join(BOOKS_DIR, bf);
    if (!fs.existsSync(full)) continue;
    const book = JSON.parse(fs.readFileSync(full, "utf8"));
    let addedInBook = 0;
    for (const ch of book.chapters || []) {
      const picks = chMap.get(String(ch.slug || ch.chapterNumber));
      if (picks) addedInBook += insertIntoSections(ch.sections, picks);
    }
    if (addedInBook > 0) {
      insertedBooks += addedInBook;
      touchedBookFiles++;
      if (!dryRun) fs.writeFileSync(full, JSON.stringify(book));
    }
  }

  console.log(JSON.stringify({
    dryRun,
    rejectedInvalidPlate,
    insertedNclex,
    insertedBooks,
    touchedBookFiles,
    uniquePlatesInExtra: uniquePlates.size
  }, null, 2));
}

const args = parseArgs(process.argv);
if (args.mode === "prepare") runPrepare(args.out);
else if (args.mode === "prepare-extra") runPrepareExtra(args.out);
else if (args.mode === "apply") runApply(args.target, args);
else if (args.mode === "apply-extra") runApplyExtra(args.target, args);
else if (args.mode === "audit") runAudit();
else {
  console.error("Specify --prepare, --prepare-extra, --apply, --apply-extra, or --audit");
  process.exit(1);
}
