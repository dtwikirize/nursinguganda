import { getEbookTheme } from "./ebookThemes";

async function loadJsPdf() {
  const { jsPDF } = await import("jspdf");
  return jsPDF;
}

async function loadImageForPdf(rawUrl) {
  if (!rawUrl || typeof window === "undefined") return null;
  try {
    const url = rawUrl.startsWith("http") || rawUrl.startsWith("data:")
      ? rawUrl
      : `${window.location.origin}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
    const img = new Image();
    img.crossOrigin = "anonymous";
    const loaded = await new Promise((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
    });
    if (!loaded || !img.naturalWidth || !img.naturalHeight) return null;
    const maxPx = 1200;
    const scale = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.88), width: w, height: h };
  } catch {
    return null;
  }
}

function cleanPdfText(raw = "") {
  return String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/•/g, "*")
    .replace(/·/g, "|")
    .replace(/→/g, "->")
    .replace(/×/g, "x")
    .replace(/÷/g, "/")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/°/g, " deg ")
    .replace(/[^\x09\x0A\x20-\x7E]/g, " ");
}

export function resolvePastPaper(paper, archiveData) {
  if (!paper) return null;
  const mcqBank = archiveData?.mcqBank || {};
  const essayBank = archiveData?.essayBank || {};
  const sectionA = (paper.mcqIds || []).map((id) => mcqBank[id]).filter(Boolean);
  const questions = Array.isArray(paper.questions) && paper.questions.length
    ? paper.questions
    : (paper.essayIds || []).map((id) => essayBank[id]).filter(Boolean);
  return { ...paper, sectionA, questions };
}

/**
 * Generates and directly triggers download of a clean binary `.pdf` file
 * (never opens the browser print dialog). All answers, rationales, marking
 * guides, and model answers render in Dark Navy RGB (15, 41, 66).
 */
export async function downloadPastPaperPdf(paper, { includeAnswers = true } = {}) {
  const jsPDF = await loadJsPdf();
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const maxWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 22;
  let y = 22;

  const ensureSpace = (neededMm = 16) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 24;
    }
  };

  const writeWrapped = (
    text,
    { font = "times", fontSize = 11.2, bold = false, italic = false, color = [17, 24, 39], indent = 0, lineH = 5.6, paraGap = 2.4 } = {}
  ) => {
    const style = bold && italic ? "bolditalic" : bold ? "bold" : italic ? "italic" : "normal";
    doc.setFont(font, style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const paragraphs = cleanPdfText(text).split("\n");
    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        y += 2.6;
        continue;
      }
      const lines = doc.splitTextToSize(trimmed, maxWidth - indent);
      for (const line of lines) {
        ensureSpace(lineH + 2);
        doc.text(line, marginX + indent, y);
        y += lineH;
      }
      y += paraGap;
    }
  };

  const drawSectionBanner = (titleText) => {
    ensureSpace(20);
    y += 3;
    doc.setFillColor(15, 41, 66);
    doc.roundedRect(marginX, y, maxWidth, 12, 2, 2, "F");
    doc.setFillColor(124, 58, 237);
    doc.rect(marginX, y, 4, 12, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(255, 255, 255);
    doc.text(cleanPdfText(titleText), marginX + 8, y + 8);
    y += 17;
  };

  const drawAnswerBox = (label, bodyText) => {
    const cleanBody = cleanPdfText(bodyText);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.2);
    const wrapped = doc.splitTextToSize(cleanBody, maxWidth - 14);
    const boxH = Math.max(16, wrapped.length * 5.2 + 13);
    ensureSpace(boxH + 5);

    doc.setFillColor(240, 245, 250);
    doc.setDrawColor(30, 58, 95);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX + 2, y, maxWidth - 2, boxH, 2, 2, "FD");
    doc.setFillColor(15, 41, 66);
    doc.rect(marginX + 2, y, 2.5, boxH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(15, 41, 66);
    doc.text(cleanPdfText(label.toUpperCase()), marginX + 8, y + 7);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.2);
    doc.setTextColor(15, 41, 66);
    doc.text(wrapped, marginX + 8, y + 13);
    y += boxH + 5;
  };

  // Top Header Banner (Dark Navy #0F2942 + Purple Accent Strip)
  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 28, pageWidth, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(cleanPdfText(paper.archiveBanner || "NURSING UGANDA  |  UHPAB & UNMEB REVISION ARCHIVE"), marginX, 12.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(219, 234, 254);
  doc.text(
    cleanPdfText(`${paper.paperCode || "UNMEB"}  |  ${paper.programmeLabel || "Nursing & Midwifery"}  |  ${paper.seriesTag || "Past Paper"}`),
    marginX,
    21
  );

  y = 40;
  writeWrapped(paper.title || "UNMEB Past Examination Paper", { font: "times", fontSize: 16.5, bold: true, color: [15, 41, 66], lineH: 7.2, paraGap: 3 });
  writeWrapped(
    `Total Marks: ${paper.totalMarks || 60} Marks   |   Duration: ${paper.duration || 120} Minutes   |   Edition: ${includeAnswers ? "Questions + Marking Guide & Model Answers" : "Student Practice Paper (Questions Only)"}`,
    { font: "helvetica", fontSize: 10, italic: true, color: [71, 85, 105], lineH: 5.0, paraGap: 4 }
  );

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // Section A: Objective Questions (A-D)
  const sectionA = paper.sectionA || [];
  if (sectionA.length > 0) {
    drawSectionBanner(`SECTION A: OBJECTIVE QUESTIONS (${sectionA.length} MARKS)`);

    sectionA.forEach((q, idx) => {
      ensureSpace(26);
      writeWrapped(`${idx + 1}. ${q.prompt}`, { font: "times", fontSize: 11.5, bold: true, color: [17, 24, 39], lineH: 5.8, paraGap: 2.2 });
      (q.options || []).forEach((opt, oi) => {
        const letter = String.fromCharCode(65 + oi);
        const isCorrect = includeAnswers && Number(q.answerIndex) === oi;
        writeWrapped(
          `${letter}.  ${opt}${isCorrect ? "   [CORRECT ANSWER]" : ""}`,
          {
            font: "helvetica",
            fontSize: 10.6,
            bold: isCorrect,
            color: isCorrect ? [15, 41, 66] : [31, 41, 55],
            indent: 6,
            lineH: 5.4,
            paraGap: 1.6
          }
        );
      });
      if (includeAnswers && q.explanation) {
        y += 1.5;
        drawAnswerBox("Answer Rationale", q.explanation);
      }
      y += 4;
    });
  }

  // Sections B & C: Structured Short & Long Clinical Scenario Essays
  const essays = paper.questions || [];
  if (essays.length > 0) {
    drawSectionBanner("SECTIONS B & C: STRUCTURED & CLINICAL SCENARIO ESSAYS");

    essays.forEach((q, qi) => {
      ensureSpace(28);
      writeWrapped(
        `Question ${qi + 1} (${q.section || "Essay"}  |  ${q.marks || 10} Marks)${q.topic ? ` — ${q.topic}` : ""}`,
        { font: "helvetica", fontSize: 11.2, bold: true, color: [15, 41, 66], lineH: 5.8, paraGap: 2.2 }
      );
      writeWrapped(q.prompt || "", { font: "times", fontSize: 11.5, bold: true, color: [17, 24, 39], lineH: 6.0, paraGap: 3.5 });

      if (includeAnswers) {
        if (Array.isArray(q.markingPoints) && q.markingPoints.length > 0) {
          drawAnswerBox(`Marking Scheme (${q.marks || 10} Marks)`, q.markingPoints.map((pt) => `• ${pt}`).join("\n"));
        }
        if (q.subjectDefinition?.definition) {
          drawAnswerBox(`Core Definition (${q.subjectDefinition.term || q.topic || "Concept"})`, q.subjectDefinition.definition);
        }
        if (q.modelAnswer) {
          drawAnswerBox("Model Examiner Answer", q.modelAnswer);
        }
        if (q.examinerTip) {
          writeWrapped(`Examiner Tip: ${q.examinerTip}`, { font: "helvetica", fontSize: 10, italic: true, color: [71, 85, 105], indent: 4, lineH: 5.0 });
        }
      } else {
        y += 14;
      }
      y += 5;
    });
  }

  // Running Header (pages 2..N) & Formal Footer (all pages)
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (p > 1) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      doc.setTextColor(15, 41, 66);
      doc.text(cleanPdfText(paper.title || "UNMEB Past Examination Paper").slice(0, 56), marginX, 12);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(cleanPdfText(paper.paperCode || "UNMEB"), pageWidth - marginX, 12, { align: "right" });
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.line(marginX, 15, pageWidth - marginX, 15);
    }
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text("Nursing Uganda (nursinguganda.com)  •  UHPAB / UNMEB Revision Archive (UCG 2023 & WHO Aligned)", marginX, pageHeight - 9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 41, 66);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 9, { align: "right" });
  }

  const safeSlug = String(paper.id || "unmeb-past-paper").replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  const suffix = includeAnswers ? "with-answers" : "questions-only";
  doc.save(`nursing-uganda-${safeSlug}-${suffix}.pdf`);
}

/**
 * Generates and directly triggers binary download of a premium full-color medical textbook `.pdf`
 * modeled after OpenStax / Elsevier clinical handbooks:
 *  - Page 1: Full-bleed specialty colored textbook cover page with spine stripe & edition badge
 *  - Page 2: Editorial Governance & Styled Table of Contents
 *  - Interior: Chapter divider banners, running headers, edge thumb tabs, clinical callout cards,
 *    bold lead-in terms, and shaded Master Bibliography.
 */
export async function downloadEbookPdf(ebook, themeOverrideId = "") {
  if (!ebook) return;
  const jsPDF = await loadJsPdf();
  const theme = getEbookTheme(ebook, themeOverrideId);
  const P = theme.primaryRgb;
  const A = theme.accentRgb;
  const T = theme.tintRgb;
  const S = theme.softRgb;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 22;
  const maxWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 23;
  let y = 26;

  // Preload cover image + chapter figures in parallel for crisp PDF embedding
  const figureUrls = new Set();
  if (ebook.coverImage) figureUrls.add(ebook.coverImage);
  for (const ch of ebook.chapters || []) {
    for (const sec of ch.sections || []) {
      for (const blk of sec.blocks || []) {
        if (blk?.type === "figure" && (blk.src || blk.image)) {
          figureUrls.add(blk.src || blk.image);
        }
      }
    }
  }
  const imageCache = new Map();
  await Promise.all(
    Array.from(figureUrls).map(async (src) => {
      const loaded = await loadImageForPdf(src);
      if (loaded) imageCache.set(src, loaded);
    })
  );

  // ── PAGE 1: FORMAL COLORED TEXTBOOK COVER PAGE ──
  doc.setFillColor(P[0], P[1], P[2]);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Left vertical accent spine stripe
  doc.setFillColor(A[0], A[1], A[2]);
  doc.rect(0, 0, 12, pageHeight, "F");
  doc.setFillColor(255, 255, 255);
  doc.rect(12, 0, 0.8, pageHeight, "F");

  // Top publisher ribbon
  doc.setFillColor(A[0], A[1], A[2]);
  doc.rect(24, 22, pageWidth - 40, 11, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(cleanPdfText(`NURSING UGANDA CLINICAL PRESS   |   ${theme.vol}   |   OPEN ACCESS TEXTBOOK`), 28, 29);

  // Cover Series & Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  doc.text(cleanPdfText(`${theme.series}   •   ${(ebook.category || "CLINICAL NURSING").toUpperCase()}`), 24, 46);

  doc.setFont("times", "bold");
  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  const coverTitleLines = doc.splitTextToSize(cleanPdfText(ebook.title || "Nursing Uganda Clinical eBook"), pageWidth - 44);
  doc.text(coverTitleLines, 24, 62);

  const subStartY = 62 + coverTitleLines.length * 10.5 + 4;
  if (ebook.subtitle) {
    doc.setFont("times", "italic");
    doc.setFontSize(13);
    doc.setTextColor(226, 232, 240);
    doc.text(doc.splitTextToSize(cleanPdfText(ebook.subtitle), pageWidth - 44), 24, subStartY);
  }

  // Cover Specimen Image Window
  const coverAsset = ebook.coverImage ? imageCache.get(ebook.coverImage) : null;
  if (coverAsset) {
    const winX = 24;
    const winY = 114;
    const winW = pageWidth - 40;
    const winH = 74;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(winX, winY, winW, winH, 2.5, 2.5, "F");
    doc.setDrawColor(A[0], A[1], A[2]);
    doc.setLineWidth(1.2);
    doc.roundedRect(winX, winY, winW, winH, 2.5, 2.5, "S");
    const pad = 2.5;
    const ratio = Math.min((winW - pad * 2) / coverAsset.width, (winH - pad * 2) / coverAsset.height);
    const drawW = coverAsset.width * ratio;
    const drawH = coverAsset.height * ratio;
    doc.addImage(coverAsset.dataUrl, "JPEG", winX + (winW - drawW) / 2, winY + (winH - drawH) / 2, drawW, drawH);
  }

  // Lower Editorial Panel
  const panelY = coverAsset ? 196 : 154;
  const panelH = coverAsset ? 72 : 84;
  doc.setFillColor(S[0], S[1], S[2]);
  doc.rect(24, panelY, pageWidth - 40, panelH, "F");
  doc.setFillColor(A[0], A[1], A[2]);
  doc.rect(24, panelY, 4, panelH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(P[0], P[1], P[2]);
  doc.text("CURRICULUM ALIGNMENT & EDITORIAL CREDENTIALS", 34, panelY + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  const coverMetaLines = [
    `Clinical Reviewer: ${ebook.clinicalReviewer || "Nursing Uganda Clinical Review Desk"}`,
    `Standards: Uganda Clinical Guidelines (UCG 2023), UNMEB / UHPAB Syllabi & WHO`,
    `Contents: ${(ebook.chapters || []).length} Structured Chapters   |   ${(ebook.references || []).length} References`,
    `Edition: ${ebook.updatedAt || "2026"}   |   Published by nursinguganda.com`
  ];
  coverMetaLines.forEach((line, idx) => {
    doc.text(cleanPdfText(`• ${line}`), 34, panelY + 23 + idx * 10.5);
  });

  // Cover bottom strip
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text("nursinguganda.com   |   Free Peer-Reviewed Nursing & Midwifery Revision Series", 24, pageHeight - 14);

  // Track active chapter name per page for running headers & thumb tabs
  const pageChapters = {};
  let currentRunningSection = "Editorial Imprint";

  const addInteriorPage = (chapterTag = currentRunningSection) => {
    doc.addPage();
    const pgNo = doc.getNumberOfPages();
    pageChapters[pgNo] = chapterTag;
    y = 26;
  };

  const ensureSpace = (neededMm = 16) => {
    if (y + neededMm > bottomLimit) {
      addInteriorPage(currentRunningSection);
    }
  };

  const writeWrapped = (
    text,
    { font = "times", fontSize = 11.5, bold = false, italic = false, color = [24, 33, 47], indent = 0, lineH = 6.0, paraGap = 3.0 } = {}
  ) => {
    const style = bold && italic ? "bolditalic" : bold ? "bold" : italic ? "italic" : "normal";
    doc.setFont(font, style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const paragraphs = cleanPdfText(text).split("\n");
    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        y += 3;
        continue;
      }
      const lines = doc.splitTextToSize(trimmed, maxWidth - indent);
      for (const line of lines) {
        ensureSpace(lineH + 2);
        doc.text(line, marginX + indent, y);
        y += lineH;
      }
      y += paraGap;
    }
  };

  const drawCalloutBox = (label, bodyText) => {
    const cleanBody = cleanPdfText(bodyText);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    const wrapped = doc.splitTextToSize(cleanBody, maxWidth - 14);
    const boxHeight = Math.max(18, wrapped.length * 5.4 + 14);
    ensureSpace(boxHeight + 6);

    doc.setFillColor(T[0], T[1], T[2]);
    doc.setDrawColor(A[0], A[1], A[2]);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, y, maxWidth, boxHeight, 2, 2, "FD");
    doc.setFillColor(A[0], A[1], A[2]);
    doc.rect(marginX, y, 2.5, boxHeight, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(A[0], A[1], A[2]);
    doc.text(cleanPdfText(label.toUpperCase()), marginX + 7, y + 7.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(P[0], P[1], P[2]);
    doc.text(wrapped, marginX + 7, y + 14);
    y += boxHeight + 6;
  };

  const drawFigureBox = (figNumLabel, src, caption) => {
    const asset = imageCache.get(src);
    if (!asset) return;
    const capText = cleanPdfText(`${figNumLabel}: ${caption || ""}`);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.8);
    const capLines = doc.splitTextToSize(capText, maxWidth - 12);

    const availW = maxWidth - 10;
    const maxImgH = 68;
    const ratio = Math.min(availW / asset.width, maxImgH / asset.height);
    const imgW = asset.width * ratio;
    const imgH = asset.height * ratio;
    const totalBoxH = imgH + capLines.length * 4.8 + 14;

    ensureSpace(totalBoxH + 6);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, y, maxWidth, totalBoxH, 2, 2, "FD");

    doc.addImage(asset.dataUrl, "JPEG", marginX + (maxWidth - imgW) / 2, y + 5, imgW, imgH);

    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.8);
    doc.setTextColor(71, 85, 105);
    doc.text(capLines, marginX + 6, y + imgH + 10);
    y += totalBoxH + 6;
  };

  // ── PAGE 2: FORMAL TITLE & EDITORIAL IMPRINT PAGE ──
  addInteriorPage("Editorial Imprint");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(A[0], A[1], A[2]);
  doc.text(cleanPdfText(`${theme.series}  •  ${theme.vol}`), marginX, y + 4);
  y += 14;

  doc.setFont("times", "bold");
  doc.setFontSize(22);
  doc.setTextColor(P[0], P[1], P[2]);
  const titlePageLines = doc.splitTextToSize(cleanPdfText(ebook.title || "Nursing Uganda Clinical eBook"), maxWidth);
  doc.text(titlePageLines, marginX, y);
  y += titlePageLines.length * 9.5 + 4;

  if (ebook.subtitle) {
    doc.setFont("times", "italic");
    doc.setFontSize(13);
    doc.setTextColor(71, 85, 105);
    const subLines = doc.splitTextToSize(cleanPdfText(ebook.subtitle), maxWidth);
    doc.text(subLines, marginX, y);
    y += subLines.length * 6.5 + 8;
  }

  doc.setDrawColor(A[0], A[1], A[2]);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, marginX + 54, y);
  y += 12;

  writeWrapped(
    `Published by Nursing Uganda Clinical Press (nursinguganda.com). Prepared for nursing and midwifery students and clinicians aligned with Uganda Clinical Guidelines (UCG 2023), UNMEB / UHPAB curricula, and WHO clinical protocols.`,
    { font: "times", fontSize: 11.5, lineH: 6.2, paraGap: 5 }
  );
  writeWrapped(
    `Clinical Reviewer: ${ebook.clinicalReviewer || "Nursing Uganda Clinical Review Desk"}\nEdition Year: ${ebook.updatedAt || "2026"}\nLicense: Free Open-Access Educational Study Edition`,
    { font: "helvetica", fontSize: 10.5, color: [51, 65, 85], lineH: 6.0, paraGap: 6 }
  );

  y += 4;
  drawCalloutBox(
    "HOW TO USE THIS TEXTBOOK FOR EXAMS",
    "Read bold clinical definitions first, study the embedded anatomical and clinical figures carefully, master highlighted Nursing Priority & Safety pearls, and verify protocols against the bibliography at the end of this volume."
  );

  // ── PAGE 3: TABLE OF CONTENTS (PAGE NUMBERS FILLED ON SECOND PASS) ──
  currentRunningSection = "Table of Contents";
  addInteriorPage(currentRunningSection);
  doc.setFillColor(S[0], S[1], S[2]);
  doc.roundedRect(marginX, y, maxWidth, 17, 2, 2, "F");
  doc.setFillColor(P[0], P[1], P[2]);
  doc.rect(marginX, y, 3.5, 17, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(P[0], P[1], P[2]);
  doc.text("TABLE OF CONTENTS", marginX + 8, y + 11);
  y += 25;

  const tocEntries = [];
  (ebook.chapters || []).forEach((ch, idx) => {
    ensureSpace(14);
    const rowPage = doc.getNumberOfPages();
    const rowY = y;
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
    doc.rect(marginX, y - 5, maxWidth, 10.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(A[0], A[1], A[2]);
    doc.text(`CH ${String(ch.chapterNumber).padStart(2, "0")}`, marginX + 3, y + 1.5);

    doc.setFont("times", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(P[0], P[1], P[2]);
    const chLabel = cleanPdfText(ch.title).slice(0, 62);
    doc.text(chLabel, marginX + 21, y + 1.5);

    tocEntries.push({ chapterNumber: ch.chapterNumber, page: rowPage, y: rowY + 1.5 });
    y += 12;
  });

  // ── CHAPTER PAGES ──
  const chapterStartPages = {};
  for (const ch of ebook.chapters || []) {
    currentRunningSection = `Chapter ${ch.chapterNumber}: ${ch.title}`;
    addInteriorPage(currentRunningSection);
    chapterStartPages[ch.chapterNumber] = doc.getNumberOfPages();

    // Formal Chapter Opener Banner
    doc.setFont("times", "bold");
    doc.setFontSize(19);
    const chTitleLines = doc.splitTextToSize(cleanPdfText(ch.title), maxWidth - 18);
    const headerH = 22 + chTitleLines.length * 8.2;
    doc.setFillColor(P[0], P[1], P[2]);
    doc.roundedRect(marginX, y, maxWidth, headerH, 2.5, 2.5, "F");
    doc.setFillColor(A[0], A[1], A[2]);
    doc.rect(marginX, y, 5, headerH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(219, 234, 254);
    doc.text(`CHAPTER ${String(ch.chapterNumber).padStart(2, "0")}   |   ${cleanPdfText(theme.series)}`, marginX + 10, y + 9);

    doc.setFont("times", "bold");
    doc.setFontSize(19);
    doc.setTextColor(255, 255, 255);
    doc.text(chTitleLines, marginX + 10, y + 19);
    y += headerH + 9;

    if (ch.excerpt) {
      drawCalloutBox("CHAPTER CLINICAL OVERVIEW", ch.excerpt);
    }

    let figIndex = 0;
    for (const sec of ch.sections || []) {
      if (!sec.title || /^references?$/i.test(sec.title.trim())) continue;
      ensureSpace(20);
      y += 3;

      // Formal Section Heading with Accent Rule
      doc.setFont("times", "bold");
      doc.setFontSize(14);
      doc.setTextColor(P[0], P[1], P[2]);
      const secTitleLines = doc.splitTextToSize(cleanPdfText(sec.title), maxWidth);
      for (const sLine of secTitleLines) {
        ensureSpace(7.5);
        doc.text(sLine, marginX, y);
        y += 6.5;
      }
      doc.setDrawColor(A[0], A[1], A[2]);
      doc.setLineWidth(0.6);
      doc.line(marginX, y - 2.5, marginX + 44, y - 2.5);
      y += 4;

      const isPrioritySec = /nursing priority|safety|alert|teaching|uganda|mnemonic|warning/i.test(sec.title);
      if (isPrioritySec && (sec.blocks || []).length > 0 && (sec.blocks || []).length <= 4 && !(sec.blocks || []).some((b) => b.type === "figure")) {
        const joined = sec.blocks.map((b) => (b.text || "").replace(/\*\*/g, "").replace(/==/g, "")).filter(Boolean).join("\n");
        if (joined.length < 750) {
          drawCalloutBox(sec.title, joined);
          continue;
        }
      }

      for (const blk of sec.blocks || []) {
        if (blk?.type === "figure" && (blk.src || blk.image)) {
          figIndex++;
          drawFigureBox(`Figure ${ch.chapterNumber}.${figIndex}`, blk.src || blk.image, blk.caption || blk.alt || sec.title);
          continue;
        }
        const txt = (blk?.text || "").replace(/\*\*/g, "").replace(/==/g, "");
        if (!txt.trim()) continue;
        if (/^(Clinical Pearl|Nursing Priority|Key Warning|Mnemonic|Note):/i.test(txt.trim())) {
          const idx = txt.indexOf(":");
          drawCalloutBox(txt.slice(0, idx), txt.slice(idx + 1).trim());
        } else if (blk.type === "bullet") {
          writeWrapped(`•  ${txt}`, { font: "times", fontSize: 11.2, color: [31, 41, 55], indent: 6, lineH: 5.8, paraGap: 2.2 });
        } else {
          writeWrapped(txt, { font: "times", fontSize: 11.5, color: [17, 24, 39], indent: 0, lineH: 6.0, paraGap: 3.2 });
        }
      }
      y += 3;
    }
  }

  // ── MASTER BIBLIOGRAPHY PAGE ──
  let bibPage = null;
  if (Array.isArray(ebook.references) && ebook.references.length > 0) {
    currentRunningSection = "Master Clinical Bibliography";
    addInteriorPage(currentRunningSection);
    bibPage = doc.getNumberOfPages();
    doc.setFillColor(P[0], P[1], P[2]);
    doc.roundedRect(marginX, y, maxWidth, 16, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(255, 255, 255);
    doc.text("MASTER CLINICAL & TEXTBOOK BIBLIOGRAPHY", marginX + 7, y + 10.5);
    y += 24;

    ebook.references.forEach((ref, i) => {
      const cit = typeof ref === "string" ? ref : `${ref.citation || ""}${ref.url ? ` (${ref.url})` : ""}`;
      writeWrapped(`${i + 1}. ${cit}`, { font: "times", fontSize: 10.5, color: P, indent: 3, lineH: 5.4, paraGap: 2.6 });
    });
  }

  // Second pass: Fill exact page numbers into the Table of Contents
  for (const entry of tocEntries) {
    const targetPg = chapterStartPages[entry.chapterNumber];
    if (!targetPg) continue;
    doc.setPage(entry.page);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(A[0], A[1], A[2]);
    doc.text(`p. ${targetPg}`, pageWidth - marginX - 3, entry.y, { align: "right" });
  }
  if (bibPage && tocEntries.length > 0) {
    const lastToc = tocEntries[tocEntries.length - 1];
    const bibRowY = lastToc.y + 12;
    if (bibRowY < bottomLimit) {
      doc.setPage(lastToc.page);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(A[0], A[1], A[2]);
      doc.text("REF", marginX + 3, bibRowY);
      doc.setFont("times", "bold");
      doc.setFontSize(11.5);
      doc.setTextColor(P[0], P[1], P[2]);
      doc.text("Master Clinical & Textbook Bibliography", marginX + 21, bibRowY);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(A[0], A[1], A[2]);
      doc.text(`p. ${bibPage}`, pageWidth - marginX - 3, bibRowY, { align: "right" });
    }
  }

  // Apply Running Header, Outer Thumb Index Tab, and Folio Footer on pages 2..N
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    // Edge Thumb Tab along right margin
    doc.setFillColor(A[0], A[1], A[2]);
    doc.rect(pageWidth - 4, 32, 4, 24, "F");

    // Running Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(P[0], P[1], P[2]);
    doc.text(cleanPdfText(ebook.title || "Nursing Uganda Study eBook").slice(0, 44), marginX, 12);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(A[0], A[1], A[2]);
    doc.text(cleanPdfText(pageChapters[p] || "").slice(0, 40), pageWidth - marginX, 12, { align: "right" });

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginX, 15, pageWidth - marginX, 15);

    // Folio Footer
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text("Nursing Uganda (nursinguganda.com)  •  Free Open-Access Study Textbook", marginX, pageHeight - 9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(P[0], P[1], P[2]);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 9, { align: "right" });
  }

  const safeSlug = String(ebook.slug || "study-ebook").replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  doc.save(`nursing-uganda-ebook-${safeSlug}.pdf`);
}

/**
 * Generates and directly triggers binary `.pdf` download of a Learner Completion Certificate
 * (Landscape A4 framed certificate with full UNMEB/UNMC non-regulatory disclaimer).
 */
export async function downloadCertificatePdf(certificate, learnerName) {
  if (!certificate) return;
  const jsPDF = await loadJsPdf();
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Outer Dark Charcoal & Inner Purple Double Border
  doc.setDrawColor(28, 29, 31);
  doc.setLineWidth(2.6);
  doc.rect(10, 10, w - 20, h - 20);
  doc.setDrawColor(161, 55, 242);
  doc.setLineWidth(0.9);
  doc.rect(14, 14, w - 28, h - 28);

  // Header Badge
  doc.setFillColor(15, 41, 66);
  doc.roundedRect(w / 2 - 72, 24, 144, 11, 5, 5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text("NURSING UGANDA  |  CERTIFICATE OF STUDY COMPLETION", w / 2, 31, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(28, 29, 31);
  doc.text("THIS CERTIFIES THAT", w / 2, 52, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(161, 55, 242);
  const cleanRecipient = cleanPdfText(learnerName || "").trim();
  if (cleanRecipient) {
    doc.text(cleanRecipient, w / 2, 68, { align: "center" });
  }
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.7);
  doc.line(w / 2 - 58, 71, w / 2 + 58, 71);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(75, 85, 99);
  doc.text(
    "has satisfactorily completed structured revision readings and passed the 30-question Final Evaluation (>= 60%) for:",
    w / 2,
    83,
    { align: "center" }
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15, 41, 66);
  const titleLines = doc.splitTextToSize(cleanPdfText(certificate.courseTitle || "Nursing & Midwifery Course"), w - 60);
  doc.text(titleLines, w / 2, 97, { align: "center" });

  if (certificate.programmeLabel) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(106, 111, 115);
    doc.text(cleanPdfText(`Track: ${certificate.programmeLabel}`), w / 2, 113, { align: "center" });
  }

  // Summary Stats Boxes (Score | Certificate ID | Date Issued)
  const displayDate = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const boxW = 62;
  const boxH = 22;
  const startX = 20;
  const boxY = 124;
  const cards = [
    { label: "FINAL SCORE", val: `${certificate.score} / ${certificate.totalQuestions} (${certificate.percent}%)` },
    { label: "CERTIFICATE ID", val: String(certificate.certificateCode || "NU-CERT") },
    { label: "DATE ISSUED", val: cleanPdfText(displayDate) }
  ];

  cards.forEach((c, idx) => {
    const bx = startX + idx * (boxW + 7);
    doc.setFillColor(240, 245, 250);
    doc.setDrawColor(148, 179, 209);
    doc.setLineWidth(0.4);
    doc.roundedRect(bx, boxY, boxW, boxH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label, bx + boxW / 2, boxY + 7, { align: "center" });
    doc.setFontSize(10.5);
    doc.setTextColor(15, 41, 66);
    doc.text(cleanPdfText(c.val), bx + boxW / 2, boxY + 16, { align: "center" });
  });

  // Scannable Verification QR Code (No Signatories)
  try {
    const verifyCode = String(certificate.certificateCode || "NU-VERIFY");
    const verifyUrl = `https://nursinguganda.com/my-learning?verify=${encodeURIComponent(verifyCode)}`;
    const { default: QRCode } = await import("qrcode");
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 180,
      margin: 1,
      color: { dark: "#0F2942", light: "#FFFFFF" }
    });
    const qrSize = 26;
    const qrX = w - 20 - qrSize;
    const qrY = 120;
    doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("SCAN TO VERIFY", qrX + qrSize / 2, qrY + qrSize + 4, { align: "center" });
  } catch {
    // Graceful skip if canvas QR unavailable
  }

  // Regulatory Scope Notice Footer
  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(234, 179, 8);
  doc.roundedRect(20, 158, w - 40, 26, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(113, 63, 18);
  const disclaimer = cleanPdfText(
    "Scope & Regulatory Notice: This certificate attests solely to self-paced study completion on Nursing Uganda (nursinguganda.com). It is NOT an official academic transcript, practicing license, or statutory credential from UNMEB, the Uganda Nurses and Midwives Council (UNMC), or the Ministry of Health Uganda, and does not authorize independent clinical practice."
  );
  doc.text(doc.splitTextToSize(disclaimer, w - 52), 26, 166);

  const safeCode = String(certificate.certificateCode || certificate.courseSlug || "certificate").replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  doc.save(`nursing-uganda-certificate-${safeCode}.pdf`);
}

export const NURSING_TEMPLATES = [
  {
    id: "nanda-care-plan",
    title: "NANDA-I Nursing Care Plan (NCP) Worksheet",
    category: "Ward & UNMEB Practicals",
    orientation: "Landscape A4 (6-Column)",
    colorHex: "#102A43",
    desc: "6-column NANDA nursing process sheet: Assessment, Nursing Diagnosis, Expected SMART Outcome, Interventions, Scientific Rationales & Evaluation (Page 2 includes filled Pneumonia sample)."
  },
  {
    id: "who-partograph",
    title: "WHO Modified Partograph Labour Practice Chart",
    category: "Midwifery Practicum",
    orientation: "Portrait A4",
    colorHex: "#4C1D95",
    desc: "Full intrapartum monitoring grid: FHR (100-180 bpm), Liquor/Moulding, Cervical Dilatation (4-10 cm with Alert & 4-hr Action Lines), Contractions, Oxytocin & Maternal Vitals."
  },
  {
    id: "sbar-handover",
    title: "SBAR Clinical Handover & Shift Report Sheet",
    category: "Global Ward Communication",
    orientation: "Portrait A4",
    colorHex: "#064E3B",
    desc: "Structured Situation, Background, Assessment & Recommendation clinical handover template with allergies, escalation flags, and UK NMC / US NCLEX / Uganda ward boxes."
  },
  {
    id: "soap-progress",
    title: "SOAP / SOAPIE Nursing Progress Note Template",
    category: "Daily Patient Charting",
    orientation: "Portrait A4",
    colorHex: "#1E3A8A",
    desc: "Clean patient progress chart capturing Subjective complaints, Objective vitals/exam, Assessment impression, Plan, Implementation times & Evaluation outcome."
  },
  {
    id: "fluid-balance",
    title: "24-Hour Fluid Balance (Intake & Output) Chart",
    category: "Med-Surg & Paediatrics",
    orientation: "Portrait A4",
    colorHex: "#134E4A",
    desc: "Hourly oral/NGT feeds + IV fluids intake table paired with Urine, Emesis/NGT, Drain/Stool output columns and 24-hour Cumulative Net Balance summary."
  },
  {
    id: "vitals-mews",
    title: "Ward Vital Signs & MEWS/PEWS Observation Chart",
    category: "Acute & Early Warning",
    orientation: "Landscape A4",
    colorHex: "#991B1B",
    desc: "Time-stamped bedside observation table covering Temp (°C/°F), Pulse, BP, Respiratory Rate, SpO2 %, Oxygen Flow, AVPU consciousness, Pain (0-10) & escalation signature."
  },
  {
    id: "drug-kardex-mar",
    title: "Drug Kardex & Medication Administration Record (MAR)",
    category: "Pharmacology Safety",
    orientation: "Landscape A4",
    colorHex: "#0F2942",
    desc: "Structured inpatient Drug Kardex featuring allergy header box, Scheduled Regular Medicines time-slot grids, STAT/Once-Only doses, and PRN As-Required chart."
  },
  {
    id: "unmeb-case-logbook",
    title: "UNMEB Practical Case Study & Ward Logbook Form",
    category: "Logbook & OSCE Assessment",
    orientation: "Portrait A4",
    colorHex: "#312E81",
    desc: "Complete student case-presentation booklet covering Patient Biographics, Chief Complaint, HPI, Physical Exam by System, Investigations/UCG Diagnosis & Discharge Teaching."
  }
];

function drawPdfBanner(doc, { title, subtitle, colorRgb = [15, 41, 66] }) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(colorRgb[0], colorRgb[1], colorRgb[2]);
  doc.rect(0, 0, w, 20, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(cleanPdfText(title), 14, 9.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(219, 234, 254);
  doc.text(cleanPdfText(subtitle), 14, 15.5);
}

function drawGridTable(doc, startX, startY, colWidths, headers, rows, headerRgb = [15, 41, 66], rowH = 14) {
  let x = startX;
  doc.setFillColor(headerRgb[0], headerRgb[1], headerRgb[2]);
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  doc.rect(startX, startY, totalW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  headers.forEach((h, i) => {
    doc.text(cleanPdfText(h), x + 2, startY + 6);
    x += colWidths[i];
  });

  let y = startY + 9;
  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(180, 194, 210);
  doc.setLineWidth(0.25);

  rows.forEach((row, rIdx) => {
    if (y + rowH > pageH - 16) {
      doc.addPage();
      y = 18;
    }
    if (rIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(startX, y, totalW, rowH, "F");
    }
    let cx = startX;
    colWidths.forEach((cw, ci) => {
      doc.rect(cx, y, cw, rowH, "D");
      const val = String(row?.[ci] || "");
      if (val) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(17, 24, 39);
        const lines = doc.splitTextToSize(cleanPdfText(val), cw - 4);
        doc.text(lines.slice(0, Math.floor((rowH - 2) / 3.8)), cx + 2, y + 4.5);
      }
      cx += cw;
    });
    y += rowH;
  });
  return y;
}

/**
 * Generates and downloads clean structured Nursing Ward & Practical Exam Templates directly as `.pdf`.
 */
export async function downloadNursingTemplatePdf(templateId, { withSample = true } = {}) {
  const jsPDF = await loadJsPdf();
  const tpl = NURSING_TEMPLATES.find((t) => t.id === templateId) || NURSING_TEMPLATES[0];
  const isLandscape = tpl.orientation.toLowerCase().includes("landscape");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: isLandscape ? "landscape" : "portrait" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  const headerColor = tpl.id === "who-partograph" ? [76, 29, 149] : tpl.id === "sbar-handover" ? [6, 78, 59] : tpl.id === "vitals-mews" ? [153, 27, 27] : [15, 41, 66];
  drawPdfBanner(doc, {
    title: `NURSING UGANDA  |  ${tpl.title.toUpperCase()}`,
    subtitle: `Official Clinical Study & Ward Practice Form   •   nursinguganda.com   •   ${withSample ? "Printable Blank Sheet + Worked Study Example" : "Clean Printable Worksheet"}`,
    colorRgb: headerColor
  });

  // Standard Patient / Student Identification Bar
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(248, 250, 252);
  doc.rect(14, 24, w - 28, 14, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 41, 66);
  doc.text("Client / Patient Initials: ___________________   Age / Sex: _________   Ward / Unit: _________________   Date: _______________", 17, 30);
  doc.text("Student / Nurse Name: _____________________   Reg / Index No: _______________   Working Dx: ___________________________", 17, 35.5);

  if (tpl.id === "nanda-care-plan") {
    const cols = [42, 46, 42, 54, 46, 39];
    const headers = ["Assessment (S/O)", "Nursing Diagnosis", "Expected Outcomes", "Nursing Interventions", "Scientific Rationale", "Evaluation"];
    const blankRows = Array.from({ length: 5 }, () => ["", "", "", "", "", ""]);
    drawGridTable(doc, 14, 42, cols, headers, blankRows, headerColor, 26);

    if (withSample) {
      doc.addPage();
      drawPdfBanner(doc, {
        title: "WORKED EXAMPLE: SEVERE PNEUMONIA CARE PLAN (NANDA-I)",
        subtitle: "Sample filled guide styled in UNMEB / NMC / NCLEX Care Plan examination rubric",
        colorRgb: headerColor
      });
      const sampleRows = [[
        "S: Patient reports breathless pain on cough.\nO: Temp 39.1C, RR 32/min, SpO2 87% room air, RLL crackles.",
        "Impaired Gas Exchange related to alveolar inflammatory exudate AEB SpO2 87% & RR 32/min.",
        "Within 2 hours, patient maintains SpO2 >= 94%, RR <= 22/min, and effortless breathing.",
        "1. Sit upright (High-Fowler's).\n2. Humidified O2 via mask.\n3. Give ordered IV Ceftriaxone post sputum culture.\n4. Encourage oral fluids & splinted coughing.",
        "Upright position lowers diaphragm & boosts ventilation; O2 raises alveolar pO2; antibiotics eradicate pathogen; hydration thins thick secretions.",
        "Met partly at 2 hrs: SpO2 improved to 95% on 4L O2; RR reduced to 22/min."
      ]];
      drawGridTable(doc, 14, 28, cols, headers, sampleRows, headerColor, 58);
    }
  } else if (tpl.id === "who-partograph") {
    drawGridTable(
      doc,
      14,
      42,
      [34, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 16],
      ["Hour / Time", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "Notes"],
      [
        ["FHR (100-180 bpm)", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Liquor (I/C/M/B)", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Moulding (0/+/++)", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Cervix 10 cm", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Cervix 8-9 cm", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Cervix 6-7 cm", "", "", "", "", "", "", "", "", "", "", "", "Action ->"],
        ["Cervix 4-5 cm (Start)", "", "", "", "", "", "", "", "", "", "", "", "Alert ->"],
        ["Descent (5/5 - 0/5)", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Contractions / 10m", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Oxytocin IU / dpm", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Maternal BP / Pulse", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Temp / Urine (P/A)", "", "", "", "", "", "", "", "", "", "", "", ""]
      ],
      headerColor,
      16
    );
  } else if (tpl.id === "sbar-handover") {
    const sections = [
      { k: "S | SITUATION (Identify self, patient name, unit, exact active problem / urgent concern)", h: 40, sample: withSample ? "Example: Calling regarding Bed 4 Mr. M.K., 58 yrs post-laparotomy Day 1; sudden BP drop 88/54 mmHg, HR 122 bpm." : "" },
      { k: "B | BACKGROUND (Relevant diagnoses, surgery/admission date, allergies, current IV meds/fluids)", h: 48, sample: withSample ? "Example: Admitted yesterday for perforated appendix repair; known hypertensive on Amlodipine; no drug allergies." : "" },
      { k: "A | ASSESSMENT (Latest vitals, physical exam, SpO2, lab trends, clinical impression)", h: 52, sample: withSample ? "Example: Incision dressing shows fresh dark oozing; skin cool & clammy; SpO2 94% on air; urine output 15 mL past hr." : "" },
      { k: "R | RECOMMENDATION (Urgent actions requested, review timeframe, immediate bedside steps taken)", h: 48, sample: withSample ? "Example: Request stat surgical registrar review within 10 mins, cross-match order, & confirm bolus Ringer's Lactate." : "" }
    ];
    let sy = 43;
    sections.forEach((sec) => {
      doc.setFillColor(headerColor[0], headerColor[1], headerColor[2]);
      doc.rect(14, sy, w - 28, 7.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(cleanPdfText(sec.k), 17, sy + 5.2);
      doc.setDrawColor(148, 163, 184);
      doc.rect(14, sy + 7.5, w - 28, sec.h, "D");
      if (sec.sample) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(doc.splitTextToSize(cleanPdfText(sec.sample), w - 36), 17, sy + 14);
      }
      sy += 7.5 + sec.h + 5;
    });
  } else if (tpl.id === "soap-progress") {
    const blocks = [
      { label: "S | Subjective Data (Patient symptoms, pain score 0-10, concerns verbatim)", h: 36 },
      { label: "O | Objective Data (Temp, BP, HR, RR, SpO2, physical exam, labs, wound status)", h: 46 },
      { label: "A | Assessment / Nursing Diagnosis (Clinical interpretation & progress)", h: 36 },
      { label: "P | Plan (Short-term goals, diagnostic/medication/education targets)", h: 34 },
      { label: "I | Implementation (Timed nursing actions delivered & medications given)", h: 38 },
      { label: "E | Evaluation (Patient response, unmet needs, plan revision + Sign)", h: 30 }
    ];
    let sy = 42;
    blocks.forEach((b) => {
      doc.setFillColor(240, 245, 250);
      doc.setDrawColor(148, 179, 209);
      doc.rect(14, sy, w - 28, 7, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 41, 66);
      doc.text(cleanPdfText(b.label), 17, sy + 4.8);
      doc.rect(14, sy + 7, w - 28, b.h - 7, "D");
      sy += b.h + 3;
    });
  } else if (tpl.id === "fluid-balance") {
    const cols = [18, 28, 22, 22, 22, 22, 22, 26];
    const headers = ["Time", "Oral / NGT (mL)", "IV Fluid (mL)", "Blood / Drug", "Urine Out (mL)", "Emesis / NGT", "Drain / Stool", "Initials"];
    const rows = Array.from({ length: 14 }, (_, i) => [i === 13 ? "24h TOTAL" : `${String((7 + i) % 24).padStart(2, "0")}:00`, "", "", "", "", "", "", ""]);
    const endY = drawGridTable(doc, 14, 42, cols, headers, rows, headerColor, 13);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 41, 66);
    doc.text("Total 24h Intake: _________ mL   |   Total 24h Output: _________ mL   |   Net Fluid Balance (+/-): _________ mL", 14, Math.min(h - 16, endY + 9));
  } else if (tpl.id === "vitals-mews") {
    const cols = [24, 24, 24, 28, 22, 24, 24, 24, 24, 51];
    const headers = ["Time", "Temp (C/F)", "Pulse (bpm)", "BP (mmHg)", "RR /min", "SpO2 %", "O2 L/m", "AVPU", "Pain /10", "MEWS Total / Nurse Sign"];
    const rows = Array.from({ length: 10 }, () => ["", "", "", "", "", "", "", "", "", ""]);
    drawGridTable(doc, 14, 42, cols, headers, rows, headerColor, 13.5);
  } else if (tpl.id === "drug-kardex-mar") {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(220, 38, 38);
    doc.rect(14, 41, w - 28, 9, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(185, 28, 28);
    doc.text("KNOWN DRUG ALLERGIES & WEIGHT (kg): ____________________________________________________________________", 17, 47);

    const cols = [54, 28, 22, 26, 20, 20, 20, 20, 20, 39];
    const headers = ["Approved Drug Name", "Dose", "Route", "Freq", "06h", "12h", "18h", "22h", "Start", "Prescriber / Stop"];
    const rows = Array.from({ length: 8 }, () => ["", "", "", "", "", "", "", "", "", ""]);
    drawGridTable(doc, 14, 53, cols, headers, rows, headerColor, 15.5);
  } else {
    // UNMEB Practical Case Study & Ward Logbook Presentation Template
    const boxes = [
      ["1. Chief Presenting Complaint & History of Presenting Illness (SOCRATES)", 42],
      ["2. Past Medical, Surgical, Obstetric, Drug & Allergy History", 32],
      ["3. Systematic Physical Examination & Baseline Vitals Findings", 42],
      ["4. Provisional Diagnosis & Ordered Laboratory / Imaging Investigations", 34],
      ["5. Priority Nursing Diagnoses & Nursing Process Management Summary (UCG 2023)", 48],
      ["6. Outcome Evaluation, Discharge Advice & Clinical Preceptor Sign-Off", 30]
    ];
    let sy = 42;
    boxes.forEach(([title, bh]) => {
      doc.setFillColor(headerColor[0], headerColor[1], headerColor[2]);
      doc.rect(14, sy, w - 28, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(cleanPdfText(title), 17, sy + 4.9);
      doc.setDrawColor(148, 163, 184);
      doc.rect(14, sy + 7, w - 28, bh - 7, "D");
      sy += bh + 3;
    });
  }

  // Standard Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Nursing Uganda (nursinguganda.com)  •  Free Clinical Nursing Ward & Practical Form", 14, h - 8);
    doc.text(`Page ${p} of ${totalPages}`, w - 14, h - 8, { align: "right" });
  }

  doc.save(`nursing-uganda-template-${tpl.id}.pdf`);
}

/**
 * Exports an entire NCLEX-RN Course Unit (all topics, structured study tables,
 * takeaways, and textbooks references) as a crisp Obsidian Black & Blue PDF.
 */
export async function exportNclexUnitPdf(unit) {
  if (!unit) return;
  const jsPDF = await loadJsPdf();
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const maxWidth = pageWidth - marginX * 2;
  let y = 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const writeLine = (txt, { size = 9.5, bold = false, color = [9, 9, 11], indent = 0, lh = 4.6 } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const clean = cleanPdfText(String(txt || "").replace(/\*\*([^*]+)\*\*/g, "$1"));
    const lines = doc.splitTextToSize(clean, maxWidth - indent);
    for (const ln of lines) {
      ensureSpace(lh + 2);
      doc.text(ln, marginX + indent, y);
      y += lh;
    }
    y += 1;
  };

  // Obsidian Black + Blue Accent Header Banner
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, pageWidth, 26, "F");
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 24.5, pageWidth, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(147, 197, 253);
  doc.text(`NURSING UGANDA · NCLEX-RN MASTER STUDY GUIDE · ${cleanPdfText(unit.weekLabel || "")}`.toUpperCase(), marginX, 9);
  doc.setFontSize(12.5);
  doc.setTextColor(255, 255, 255);
  doc.text(cleanPdfText(unit.title || "NCLEX-RN Course Unit").slice(0, 78), marginX, 18.5);
  y = 34;

  (unit.topics || []).forEach((topic, tIdx) => {
    ensureSpace(16);
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(29, 78, 216);
    doc.rect(marginX, y - 4, maxWidth, 9, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text(cleanPdfText(`${unit.unitNumber}.${tIdx + 1} ${topic.title}`), marginX + 3, y + 1.8);
    y += 10;

    (topic.sections || []).forEach((sec) => {
      ensureSpace(10);
      writeLine(sec.title, { size: 10, bold: true, color: [29, 78, 216] });
      (sec.blocks || []).forEach((blk) => {
        if (blk.type === "paragraph") {
          writeLine(blk.text, { size: 9.2, color: [30, 41, 59] });
        } else if (blk.type === "list" && Array.isArray(blk.items)) {
          blk.items.forEach((it) => writeLine(`- ${it}`, { size: 9, indent: 3, color: [15, 23, 42] }));
        } else if (blk.type === "callout") {
          writeLine(`[${blk.title || "Clinical Rule"}] ${blk.text || ""}`, { size: 9, bold: true, color: [29, 78, 216], indent: 2 });
        } else if (blk.type === "table" && Array.isArray(blk.rows)) {
          if (blk.title) writeLine(blk.title, { size: 9.2, bold: true, color: [9, 9, 11] });
          blk.rows.forEach((row) => {
            const formatted = row.map((c) => (Array.isArray(c) ? c.join("; ") : String(c))).join("  |  ");
            writeLine(`* ${formatted}`, { size: 8.6, indent: 2, color: [30, 41, 59], lh: 4.3 });
          });
        }
      });
      y += 2;
    });
    y += 3;
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Nursing Uganda NCLEX-RN Academy · nursinguganda.com", marginX, pageHeight - 8);
    doc.text(`Page ${p} of ${pages}`, pageWidth - marginX, pageHeight - 8, { align: "right" });
  }

  doc.save(`nclex-rn-${unit.slug || "unit-guide"}.pdf`);
}



