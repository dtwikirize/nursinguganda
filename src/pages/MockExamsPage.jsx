import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
  XCircle
} from "lucide-react";
import AdSlot from "../components/AdSlot";
import CountryFlag from "../components/CountryFlag";
import CountryPastExamsPanel from "../components/CountryPastExamsPanel";
import EssayAnswerPanel from "../components/EssayAnswerPanel";
import NursingLoader from "../components/NursingLoader";
import ReferencesBox from "../components/ReferencesBox";
import { setPageSeo } from "../components/RouteSeo";
import StudyShareBar from "../components/StudyShareBar";
import { useApp } from "../context/AppContext";
import { COUNTRY_META } from "../data/countryCurricula";
import { UNMEB_PASS_ITEM, getAllAccessCartItem } from "../utils/offers";
import { QUICK_SI_US_CHEATSHEET } from "../utils/labUnits";
import { downloadPastPaperPdf, resolvePastPaper } from "../utils/pdfExport";

const NAVY_TEXT = "#0F2942";
const NAVY_BORDER = "#1E3A5F";
const NAVY_BG = "#F0F5FA";

const CORRECT_BORDER = "#16A34A";
const CORRECT_BG = "#ECFDF5";
const CORRECT_TEXT = "#14532D";
const CORRECT_BADGE_BG = "#DCFCE7";

const WRONG_BORDER = "#DC2626";
const WRONG_BG = "#FEF2F2";
const WRONG_TEXT = "#7F1D1D";
const WRONG_BADGE_BG = "#FEE2E2";

const DRAFT_KEY = "nu_mock_drafts_v1";

function readMockDrafts() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeMockDraft(key, payload) {
  try {
    const all = readMockDrafts();
    if (payload === null) delete all[key];
    else all[key] = payload;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  } catch {}
}

function formatTimer(totalSec) {
  const s = Math.max(0, Number(totalSec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function MockExamsPage() {
  const { catalog, enrollments, addToCart, user, quizAttempts, submitQuizResult, requireAuthForDownload } = useApp();
  const navigate = useNavigate();
  const { paperSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const countryParam = searchParams.get("country") || "uganda";
  const selectedCountry = COUNTRY_META[countryParam] ? countryParam : "uganda";
  const isInternationalExam = selectedCountry !== "uganda";
  const activeCountryMeta = COUNTRY_META[selectedCountry] || COUNTRY_META.uganda;

  const [data, setData] = useState(null);
  const [essayData, setEssayData] = useState(null);
  const modeTab = searchParams.get("mode") === "mcq" ? "mcq" : "essays";
  const [activeExam, setActiveExam] = useState(null);
  const [activeEssayPaper, setActiveEssayPaper] = useState(null);

  // Filters & Pagination for 109+ Past Papers
  const [paperQ, setPaperQ] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");
  const [customYearFrom, setCustomYearFrom] = useState("");
  const [customYearTo, setCustomYearTo] = useState("");
  const [scoreFilter, setScoreFilter] = useState("all"); // "all" | "unattempted" | "passed" | "review" | "high"
  const [freeOnly, setFreeOnly] = useState(false);
  const [visiblePapers, setVisiblePapers] = useState(24);

  // Practice state inside an opened past paper
  const [sectionAAnswers, setSectionAAnswers] = useState({});
  const [showSectionAKey, setShowSectionAKey] = useState(false);
  const [essayDrafts, setEssayDrafts] = useState({});
  const [revealedEssays, setRevealedEssays] = useState({});
  const [missedOnlyPaper, setMissedOnlyPaper] = useState(false);

  // Timed MCQ Drill state
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [missedOnlyDrill, setMissedOnlyDrill] = useState(false);
  const [examUnitMode, setExamUnitMode] = useState("si"); // "si" | "us"

  // Live Countdown Timer (shared between activeEssayPaper & activeExam)
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/assets/data/mock-exams.json").then((r) => r.json()),
      fetch("/assets/data/unmeb-essay-papers.json")
        .then((r) => (r.ok ? r.json() : { papers: [] }))
        .catch(() => ({ papers: [] }))
    ]).then(([mcqJson, essJson]) => {
      setData(mcqJson);
      setEssayData(essJson);
    });
  }, []);

  useEffect(() => {
    setVisiblePapers(24);
  }, [paperQ, subjectFilter, yearFilter, customYearFrom, customYearTo, scoreFilter, freeOnly]);

  const hasExamPass =
    Boolean(user?.isAdmin) || enrollments.includes("unmeb-mock-pass") || enrollments.length >= 1;

  // Deep-link restoration for /mock-exams/:paperSlug, ?paper=, and ?exam= once data loads
  const targetPaperParam = paperSlug || searchParams.get("paper") || "";
  const routePaper = useMemo(
    () => (paperSlug && essayData?.papers ? essayData.papers.find((p) => p.id === paperSlug) || null : null),
    [paperSlug, essayData]
  );

  useEffect(() => {
    if (!routePaper) return;
    setPageSeo({
      title: `${routePaper.title} | UNMEB & UHPAB Past Paper | Nursing Uganda`,
      description: `${routePaper.programmeLabel} · ${routePaper.duration} min · ${routePaper.totalMarks} marks. ${routePaper.desc}`,
      canonicalPath: `/mock-exams/${routePaper.id}`,
      type: "article"
    });
  }, [routePaper]);

  useEffect(() => {
    if (!data && !essayData) return;
    const pId = targetPaperParam;
    const eId = searchParams.get("exam");
    if (pId && essayData?.papers && activeEssayPaper?.id !== pId) {
      const found = essayData.papers.find((p) => p.id === pId);
      if (found && (found.isFreeSample || hasExamPass)) {
        const saved = readMockDrafts()[`paper:${found.id}`] || {};
        setActiveEssayPaper(found);
        setActiveExam(null);
        setSectionAAnswers(saved.sectionAAnswers || {});
        setEssayDrafts(saved.essayDrafts || {});
        setShowSectionAKey(false);
        setRevealedEssays({});
        setMissedOnlyPaper(false);
        setSecondsLeft((found.duration || 120) * 60);
        setTimerRunning(true);
      }
    } else if (eId && data?.exams && activeExam?.id !== eId) {
      const found = data.exams.find((e) => e.id === eId);
      if (found && (found.isFreeSample || hasExamPass)) {
        const saved = readMockDrafts()[`exam:${found.id}`] || {};
        setActiveExam(found);
        setActiveEssayPaper(null);
        setAnswers(saved.answers || {});
        setSubmitted(false);
        setMissedOnlyDrill(false);
        setSecondsLeft((found.duration || 60) * 60);
        setTimerRunning(true);
      }
    } else if (!pId && !eId) {
      if (activeEssayPaper) setActiveEssayPaper(null);
      if (activeExam) setActiveExam(null);
    }
  }, [searchParams, data, essayData, hasExamPass]);

  // Countdown tick
  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return;
    if ((activeExam && submitted) || (activeEssayPaper && showSectionAKey)) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning, secondsLeft, activeExam, submitted, activeEssayPaper, showSectionAKey]);

  const rawPapers = essayData?.papers || [];
  const freeSampleCount = useMemo(() => rawPapers.filter((p) => p.isFreeSample).length, [rawPapers]);

  const bestScoreFor = (slug) => {
    const matches = (quizAttempts || []).filter((a) => a.quizType === "mock_exam" && a.quizSlug === slug);
    if (!matches.length) return null;
    return Math.max(...matches.map((m) => Number(m.percent || 0)));
  };

  const subjectOptions = useMemo(() => {
    const set = new Set();
    for (const p of rawPapers) {
      if (p.subject) set.add(p.subject);
    }
    return ["All", ...[...set].sort()];
  }, [rawPapers]);

  const yearOptions = useMemo(() => {
    const set = new Set();
    for (const p of rawPapers) {
      if (p.year) set.add(String(p.year));
    }
    return ["All", ...[...set].sort((a, b) => Number(b) - Number(a))];
  }, [rawPapers]);

  const filteredPapers = useMemo(() => {
    const query = paperQ.trim().toLowerCase();
    const minY = customYearFrom ? Number(customYearFrom) : null;
    const maxY = customYearTo ? Number(customYearTo) : null;
    const list = rawPapers.filter((p) => {
      if (freeOnly && !p.isFreeSample) return false;
      if (subjectFilter !== "All" && p.subject !== subjectFilter) return false;
      const pYear = Number(p.year || 0);
      if (yearFilter === "custom") {
        if (minY && (!pYear || pYear < minY)) return false;
        if (maxY && (!pYear || pYear > maxY)) return false;
      } else if (yearFilter !== "All" && String(p.year || "") !== yearFilter) {
        return false;
      }
      if (scoreFilter !== "all") {
        const best = bestScoreFor(p.id);
        if (scoreFilter === "unattempted" && best !== null) return false;
        if (scoreFilter === "passed" && (best === null || best < 60)) return false;
        if (scoreFilter === "review" && (best === null || best >= 60)) return false;
        if (scoreFilter === "high" && (best === null || best < 80)) return false;
      }
      if (!query) return true;
      const hay = `${p.title} ${p.paperCode || ""} ${p.subject || ""} ${p.programmeLabel || ""} ${p.seriesTag || ""} ${p.desc || ""}`.toLowerCase();
      return hay.includes(query);
    });
    if (!query && subjectFilter === "All" && yearFilter === "All" && scoreFilter === "all" && !freeOnly) {
      return [...list].sort((a, b) => Number(Boolean(b.isFreeSample)) - Number(Boolean(a.isFreeSample)));
    }
    return list;
  }, [rawPapers, paperQ, subjectFilter, yearFilter, customYearFrom, customYearTo, scoreFilter, freeOnly, quizAttempts]);

  const visiblePapersSlice = useMemo(
    () => filteredPapers.slice(0, visiblePapers),
    [filteredPapers, visiblePapers]
  );

  const resolvedActivePaper = useMemo(
    () => (activeEssayPaper ? resolvePastPaper(activeEssayPaper, essayData) : null),
    [activeEssayPaper, essayData]
  );

  const examQuestions = useMemo(() => {
    if (!data?.questions || !activeExam) return [];
    const targetCount = Math.min(activeExam.count, data.questions.length);
    return data.questions.slice(0, targetCount);
  }, [data, activeExam]);

  const score = useMemo(() => {
    if (!submitted) return 0;
    return examQuestions.reduce(
      (acc, q, idx) => (answers[idx] === q.answerIndex ? acc + 1 : acc),
      0
    );
  }, [submitted, examQuestions, answers]);

  const unlockExamPass = () => {
    addToCart(UNMEB_PASS_ITEM);
    navigate("/checkout");
  };

  const unlockAllAccess = () => {
    addToCart(getAllAccessCartItem(catalog?.courses || []));
    navigate("/checkout");
  };

  const startExam = (exam) => {
    if (!exam.isFreeSample && !hasExamPass) {
      unlockExamPass();
      return;
    }
    const saved = readMockDrafts()[`exam:${exam.id}`] || {};
    setActiveExam(exam);
    setActiveEssayPaper(null);
    setAnswers(saved.answers || {});
    setSubmitted(false);
    setMissedOnlyDrill(false);
    setSecondsLeft((exam.duration || 60) * 60);
    setTimerRunning(true);
    setSearchParams({ mode: "mcq", exam: exam.id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startEssayPaper = (paper) => {
    if (!paper.isFreeSample && !hasExamPass) {
      unlockExamPass();
      return;
    }
    const saved = readMockDrafts()[`paper:${paper.id}`] || {};
    setActiveEssayPaper(paper);
    setActiveExam(null);
    setSectionAAnswers(saved.sectionAAnswers || {});
    setEssayDrafts(saved.essayDrafts || {});
    setShowSectionAKey(false);
    setRevealedEssays({});
    setMissedOnlyPaper(false);
    setSecondsLeft((paper.duration || 120) * 60);
    setTimerRunning(true);
    navigate(`/mock-exams/${paper.id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const gradeActiveExam = () => {
    if (!activeExam || submitted) return;
    setSubmitted(true);
    setTimerRunning(false);
    const total = examQuestions.length;
    const correct = examQuestions.reduce(
      (acc, q, idx) => (answers[idx] === q.answerIndex ? acc + 1 : acc),
      0
    );
    if (user && total > 0 && submitQuizResult) {
      submitQuizResult({
        quizType: "mock_exam",
        quizSlug: activeExam.id,
        quizTitle: activeExam.title,
        score: correct,
        totalQuestions: total,
        sendEmail: false
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const gradePaperSectionA = (secA) => {
    const nextReveal = !showSectionAKey;
    setShowSectionAKey(nextReveal);
    if (nextReveal) {
      setTimerRunning(false);
      const answeredCount = secA.filter((q) => sectionAAnswers[q.id] !== undefined).length;
      if (user && answeredCount > 0 && resolvedActivePaper && submitQuizResult) {
        const correctCount = secA.filter((q) => sectionAAnswers[q.id] === Number(q.answerIndex)).length;
        submitQuizResult({
          quizType: "mock_exam",
          quizSlug: resolvedActivePaper.id,
          quizTitle: `${resolvedActivePaper.paperCode} · ${resolvedActivePaper.title}`,
          score: correctCount,
          totalQuestions: secA.length,
          sendEmail: false
        });
      }
    }
  };

  // Auto-submit Timed MCQ Drill when timer expires
  useEffect(() => {
    if (activeExam && !submitted && timerRunning && secondsLeft === 0) {
      gradeActiveExam();
    }
  }, [secondsLeft, activeExam, submitted, timerRunning]);

  // Persist drafts to localStorage
  useEffect(() => {
    if (!activeEssayPaper?.id) return;
    writeMockDraft(`paper:${activeEssayPaper.id}`, { sectionAAnswers, essayDrafts });
  }, [activeEssayPaper?.id, sectionAAnswers, essayDrafts]);

  useEffect(() => {
    if (!activeExam?.id || submitted) return;
    writeMockDraft(`exam:${activeExam.id}`, { answers });
  }, [activeExam?.id, answers, submitted]);

  const handleDownloadPdf = (paper, includeAnswers = true) => {
    if (!requireAuthForDownload(paper?.title || "this past paper PDF")) return;
    if (!paper.isFreeSample && !hasExamPass) {
      unlockExamPass();
      return;
    }
    const full = resolvePastPaper(paper, essayData);
    if (full) {
      downloadPastPaperPdf(full, { includeAnswers });
    }
  };

  const toggleAllRubrics = (reveal) => {
    if (!resolvedActivePaper) return;
    setShowSectionAKey(reveal);
    const next = {};
    for (const q of resolvedActivePaper.questions || []) {
      next[q.id] = reveal;
    }
    setRevealedEssays(next);
  };

  if (!data) {
    return (
      <main className="nu-section">
        <div className="nu-container">
          <NursingLoader label="Loading 109 UHPAB / UNMEB Past Papers Archive..." />
        </div>
      </main>
    );
  }

  return (
    <main className={isInternationalExam ? "nu-hub-blue" : ""}>
      <div className="nu-hub-subnav">
        <div className="nu-hub-subnav-inner">
          <div className="nu-hub-breadcrumbs">
            <span style={{ color: "#1c1d1f", fontWeight: 700 }}>Country Past Exams Archive:</span>
          </div>
          <div className="nu-hub-switcher" aria-label="Choose country past exams">
            {Object.values(COUNTRY_META).map((c) => {
              const active = c.key === selectedCountry;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSearchParams(c.key === "uganda" ? {} : { country: c.key })}
                  className={`nu-hub-switch-pill ${active ? "is-active" : ""}`}
                >
                  <CountryFlag code={c.flag} width={15} />
                  <span>{c.key === "uganda" ? `Uganda (${rawPapers.length})` : c.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isInternationalExam ? (
        <section className="nu-section" style={{ background: "#ffffff", minHeight: "76vh" }}>
          <div className="nu-container" style={{ maxWidth: 1120 }}>
            <CountryPastExamsPanel
              countryKey={selectedCountry}
              countryName={activeCountryMeta.name}
              examBadge={activeCountryMeta.examBadge}
            />
          </div>
        </section>
      ) : (
        <>
          <section className="nu-cl-hero">
        <div className="nu-container">
          <span className="nu-badge nu-badge-bestseller" style={{ marginBottom: 10 }}>
            UHPAB &amp; UNMEB Archive · {rawPapers.length}+ Past Papers
          </span>
          <h1>UNMEB &amp; UHPAB Past Papers Archive ({rawPapers.length} Papers · Direct PDF)</h1>
          <p className="nu-cl-subtitle" style={{ maxWidth: 780 }}>
            Practice complete <strong>Section A (MCQs)</strong>, <strong>Section B (Short Essays)</strong>, and{" "}
            <strong>Section C (Clinical Scenario Essays)</strong> across 18 Certificate &amp; Diploma Nursing and Midwifery subjects (2019–2025).
            Check answers with instant green/red grading, review structured model essays, or save any paper directly as a binary <strong>.pdf</strong> file.
          </p>
          <div style={{ marginTop: 14 }}>
            <StudyShareBar
              compact
              variant="dark"
              path="/mock-exams"
              label="Share Past Papers on WhatsApp"
              shareText="109+ UNMEB & UHPAB Nursing and Midwifery Past Papers with Dark Navy PDF Answers on Nursing Uganda:"
            />
          </div>
        </div>
      </section>

      <section className="nu-section">
        <div className="nu-container">
          {routePaper && !resolvedActivePaper && (
            <div
              style={{
                border: "2px solid #1E3A5F",
                background: "#F0F5FA",
                borderRadius: 12,
                padding: 22,
                marginBottom: 22,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 16
              }}
            >
              <div style={{ maxWidth: 680 }}>
                <span className="nu-badge nu-badge-highyield" style={{ marginBottom: 8 }}>
                  {routePaper.paperCode} · {routePaper.seriesTag} · {routePaper.totalMarks} Marks
                </span>
                <h2 style={{ margin: "0 0 6px", color: NAVY_TEXT }}>{routePaper.title}</h2>
                <p style={{ margin: "0 0 8px", fontSize: "0.9rem", color: "#334155" }}>{routePaper.desc}</p>
                <small style={{ color: "#475569", fontWeight: 600 }}>
                  {routePaper.programmeLabel} · {routePaper.duration} minutes · Section A MCQs &amp; Sections B/C Essays
                </small>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="nu-btn nu-btn-primary" onClick={() => startEssayPaper(routePaper)}>
                  <Lock size={15} /> Unlock All {rawPapers.length} Papers · $4.99
                </button>
                <button type="button" className="nu-btn nu-btn-outline" onClick={() => navigate("/mock-exams")}>
                  Browse All Papers
                </button>
              </div>
            </div>
          )}
          {!hasExamPass && !activeExam && !resolvedActivePaper && !routePaper && (
            <div className="nu-allaccess-banner" style={{ marginBottom: 20 }}>
              <div className="nu-allaccess-copy">
                <span className="nu-allaccess-eyebrow">PAST PAPER PASS OR FULL SITE ACCESS</span>
                <h3>Unlock All {rawPapers.length}+ Past Papers ($4.99) | or All 85 Courses ($34.99)</h3>
                <p>
                  Get every UNMEB &amp; UHPAB marking guide, timed mock drill &amp; PDF export | or unlock every course sitewide.
                </p>
              </div>
              <div className="nu-allaccess-cta" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="nu-btn nu-btn-primary" onClick={unlockExamPass}>
                  Exam Pass · $4.99
                </button>
                <button type="button" className="nu-btn nu-btn-outline" style={{ color: "#fff", borderColor: "#64748b" }} onClick={unlockAllAccess}>
                  All-Access ({catalog?.courses?.length || 85} Units) · $34.99
                </button>
              </div>
            </div>
          )}
          {!activeExam && !resolvedActivePaper ? (
            <>
              {/* Format Switcher Tabs & International SI/US Lab Reference Bar */}
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <div className="nu-tabs" style={{ marginBottom: 0, flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    className={`nu-tab ${modeTab === "essays" ? "active" : ""}`}
                    onClick={() => setSearchParams({})}
                  >
                    <FileText size={15} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
                    UHPAB / UNMEB Past Papers Archive ({rawPapers.length})
                  </button>
                  <button
                    type="button"
                    className={`nu-tab ${modeTab === "mcq" ? "active" : ""}`}
                    onClick={() => setSearchParams({ mode: "mcq" })}
                  >
                    <CheckCircle2 size={15} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
                    Timed MCQ Speed &amp; Full Mock Drills ({(data.exams || []).length})
                  </button>
                </div>

                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#fff", border: "1px solid var(--nu-border)", borderRadius: 8, padding: "4px 8px" }}>
                  <Globe2 size={14} color={NAVY_TEXT} />
                  <span style={{ fontSize: "0.76rem", fontWeight: 700, color: NAVY_TEXT }}>Exam Lab Units:</span>
                  <button
                    type="button"
                    onClick={() => setExamUnitMode("si")}
                    style={{
                      padding: "4px 9px",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      borderRadius: 5,
                      border: 0,
                      background: examUnitMode === "si" ? NAVY_TEXT : "transparent",
                      color: examUnitMode === "si" ? "#fff" : "#475569"
                    }}
                  >
                    SI (mmol/L)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExamUnitMode("us")}
                    style={{
                      padding: "4px 9px",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      borderRadius: 5,
                      border: 0,
                      background: examUnitMode === "us" ? NAVY_TEXT : "transparent",
                      color: examUnitMode === "us" ? "#fff" : "#475569"
                    }}
                  >
                    US (mg/dL)
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "8px 12px", marginBottom: 16, background: "#fff", border: "1px solid var(--nu-border-light)", borderRadius: 8, fontSize: "0.77rem", color: "#334155" }}>
                <strong style={{ color: NAVY_TEXT }}>
                  {examUnitMode === "si" ? "SI Lab Ranges (Uganda/UK/Canada):" : "US / NCLEX Lab Ranges (mg/dL, °F):"}
                </strong>
                {QUICK_SI_US_CHEATSHEET.map((item) => (
                  <span key={item.test}>
                    {item.test}: <strong style={{ color: NAVY_TEXT }}>{examUnitMode === "si" ? item.si : item.us}</strong>
                  </span>
                ))}
                <Link to="/global-nursing" style={{ color: "#6d28d9", fontWeight: 700, marginLeft: "auto" }}>
                  International Nursing Guides &rarr;
                </Link>
              </div>

              {modeTab === "essays" ? (
                <>
                  {essayData?.disclaimer && (
                    <div
                      style={{
                        padding: "12px 16px",
                        borderRadius: 10,
                        background: NAVY_BG,
                        border: `1px solid ${NAVY_BORDER}`,
                        fontSize: "0.84rem",
                        color: NAVY_TEXT,
                        marginBottom: 18
                      }}
                    >
                      <BookOpen size={14} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
                      {essayData.disclaimer}
                    </div>
                  )}

                  {/* Search + Subject + Year Filters */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 12,
                      marginBottom: 20,
                      padding: 16,
                      background: "#fff",
                      border: "1px solid var(--nu-border)",
                      borderRadius: 10
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid var(--nu-border)", borderRadius: 6, padding: "0 12px", height: 42 }}>
                      <Search size={16} color="#64748b" />
                      <input
                        type="search"
                        value={paperQ}
                        onChange={(e) => setPaperQ(e.target.value)}
                        placeholder="Search code (CN 111), subject, or year..."
                        aria-label="Search past papers"
                        style={{ border: 0, outline: "none", width: "100%", fontSize: "0.88rem" }}
                      />
                    </div>
                    <select
                      value={subjectFilter}
                      onChange={(e) => setSubjectFilter(e.target.value)}
                      aria-label="Filter by subject"
                      style={{ height: 42, padding: "0 10px", border: "1px solid var(--nu-border)", borderRadius: 6, fontSize: "0.88rem", background: "#fff" }}
                    >
                      {subjectOptions.map((s) => (
                        <option key={s} value={s}>{s === "All" ? "All 18 Subjects / Courses" : s}</option>
                      ))}
                    </select>
                    <select
                      value={yearFilter}
                      onChange={(e) => setYearFilter(e.target.value)}
                      aria-label="Filter by examination year"
                      style={{ height: 42, padding: "0 10px", border: "1px solid var(--nu-border)", borderRadius: 6, fontSize: "0.88rem", background: "#fff" }}
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>{y === "All" ? "All Sittings (2019–2025)" : `${y} Examination Series`}</option>
                      ))}
                      <option value="custom">Custom Date / Year Range...</option>
                    </select>
                    {yearFilter === "custom" && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <input
                          type="number"
                          min="2010"
                          max="2030"
                          value={customYearFrom}
                          onChange={(e) => setCustomYearFrom(e.target.value)}
                          placeholder="From (e.g. 2020)"
                          aria-label="Custom start year"
                          style={{ height: 42, width: "100%", padding: "0 10px", border: "1px solid var(--nu-border)", borderRadius: 6, fontSize: "0.86rem" }}
                        />
                        <span style={{ color: "#64748b", fontWeight: 700 }}>–</span>
                        <input
                          type="number"
                          min="2010"
                          max="2030"
                          value={customYearTo}
                          onChange={(e) => setCustomYearTo(e.target.value)}
                          placeholder="To (e.g. 2025)"
                          aria-label="Custom end year"
                          style={{ height: 42, width: "100%", padding: "0 10px", border: "1px solid var(--nu-border)", borderRadius: 6, fontSize: "0.86rem" }}
                        />
                      </div>
                    )}
                    <select
                      value={scoreFilter}
                      onChange={(e) => setScoreFilter(e.target.value)}
                      aria-label="Filter by score percentage"
                      style={{ height: 42, padding: "0 10px", border: "1px solid var(--nu-border)", borderRadius: 6, fontSize: "0.88rem", background: "#fff" }}
                    >
                      <option value="all">All Score %</option>
                      <option value="unattempted">Not Attempted Yet</option>
                      <option value="passed">Passed (&ge; 60%)</option>
                      <option value="high">High Score (&ge; 80%)</option>
                      <option value="review">Needs Review (&lt; 60%)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setFreeOnly((v) => !v)}
                      className={`nu-btn ${freeOnly ? "nu-btn-primary" : "nu-btn-outline"}`}
                      style={{ height: 42, fontSize: "0.84rem", justifyContent: "center" }}
                    >
                      <Sparkles size={14} /> {freeOnly ? `Showing Free Samples (${freeSampleCount})` : `Free Samples Only (${freeSampleCount})`}
                    </button>
                  </div>

                  <div style={{ fontSize: "0.86rem", color: "var(--nu-ink-muted)", marginBottom: 14 }}>
                    Showing <strong>{visiblePapersSlice.length}</strong> of <strong>{filteredPapers.length}</strong> UHPAB / UNMEB past papers
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(305px, 1fr))",
                      gap: 18,
                      marginBottom: 24
                    }}
                  >
                    {visiblePapersSlice.map((paper) => {
                      const unlocked = paper.isFreeSample || hasExamPass;
                      const bestPct = bestScoreFor(paper.id);
                      return (
                        <article
                          key={paper.id}
                          style={{
                            border: "1px solid var(--nu-border)",
                            borderRadius: 12,
                            padding: 20,
                            background: "#fff",
                            display: "flex",
                            flexDirection: "column",
                            gap: 9
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span className={`nu-badge ${unlocked ? "nu-badge-free" : "nu-badge-highyield"}`}>
                                {paper.isFreeSample ? "Free Sample Paper" : unlocked ? "Unlocked" : "Exam Pass ($4.99)"}
                              </span>
                              {bestPct !== null && (
                                <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: "0.72rem", fontWeight: 700, background: bestPct >= 60 ? CORRECT_BADGE_BG : WRONG_BADGE_BG, color: bestPct >= 60 ? CORRECT_TEXT : WRONG_TEXT }}>
                                  Best: {bestPct}%
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: "0.8rem", color: "var(--nu-ink-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Clock size={13} /> {paper.duration} min · {paper.totalMarks} Marks
                            </span>
                          </div>
                          <div style={{ fontSize: "0.74rem", fontWeight: 700, color: NAVY_TEXT, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            {paper.paperCode} · {paper.programmeLabel}
                          </div>
                          <h2 style={{ fontSize: "1.04rem", margin: 0, lineHeight: 1.35 }}>{paper.title}</h2>
                          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--nu-ink-muted)", flex: 1 }}>
                            {paper.desc}
                          </p>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 4 }}>
                            <button
                              type="button"
                              className={`nu-btn ${unlocked ? "nu-btn-primary" : "nu-btn-outline"}`}
                              style={{ flex: "1 1 150px", fontSize: "0.82rem" }}
                              onClick={() => startEssayPaper(paper)}
                            >
                              {unlocked ? (
                                `Open Paper & Answers`
                              ) : (
                                <>
                                  <Lock size={14} /> Unlock ({paper.seriesTag?.split(" ")[0]})
                                </>
                              )}
                            </button>
                            {unlocked && (
                              <button
                                type="button"
                                className="nu-btn nu-btn-outline"
                                style={{ fontSize: "0.8rem", borderColor: NAVY_BORDER, color: NAVY_TEXT }}
                                onClick={() => handleDownloadPdf(paper, true)}
                                title="Download direct binary PDF with full answers"
                              >
                                <Download size={14} /> PDF
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {visiblePapersSlice.length < filteredPapers.length && (
                    <div style={{ textAlign: "center", marginBottom: 30 }}>
                      <button
                        type="button"
                        className="nu-btn nu-btn-outline nu-btn-lg"
                        onClick={() => setVisiblePapers((v) => v + 24)}
                      >
                        Load More Past Papers (Showing {visiblePapersSlice.length} of {filteredPapers.length})
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
                    gap: 20,
                    marginBottom: 32
                  }}
                >
                  {data.exams.map((ex) => {
                    const unlocked = ex.isFreeSample || hasExamPass;
                    const bestPct = bestScoreFor(ex.id);
                    return (
                      <article key={ex.id} style={{ border: "1px solid var(--nu-border)", borderRadius: 12, padding: 22, background: "#fff", display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span className={`nu-badge ${unlocked ? "nu-badge-free" : "nu-badge-highyield"}`}>
                              {ex.isFreeSample ? "Free Sample" : unlocked ? "Unlocked" : "Exam Pass ($4.99)"}
                            </span>
                            {bestPct !== null && (
                              <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: "0.72rem", fontWeight: 700, background: bestPct >= 60 ? CORRECT_BADGE_BG : WRONG_BADGE_BG, color: bestPct >= 60 ? CORRECT_TEXT : WRONG_TEXT }}>
                                Best: {bestPct}%
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: "0.82rem", color: "var(--nu-ink-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Clock size={14} /> {ex.duration} min
                          </span>
                        </div>
                        <h2 style={{ fontSize: "1.12rem", margin: 0 }}>{ex.title}</h2>
                        <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--nu-ink-muted)", flex: 1 }}>{ex.desc}</p>
                        <button
                          type="button"
                          className={`nu-btn ${unlocked ? "nu-btn-primary" : "nu-btn-outline"}`}
                          onClick={() => startExam(ex)}
                        >
                          {unlocked ? (
                            `Start ${ex.count}-Question Paper`
                          ) : (
                            <>
                              <Lock size={15} /> Unlock All Mock Papers
                            </>
                          )}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              <AdSlot slot="mock-exams-hub" />
              <ReferencesBox references={data.references} heading="Official Examination Blueprints & Guideline Sources" />
            </>
          ) : resolvedActivePaper ? (
            <div style={{ maxWidth: 900, margin: "0 auto" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 22,
                  paddingBottom: 14,
                  borderBottom: "1px solid var(--nu-border)"
                }}
              >
                <div>
                  <span className="nu-badge nu-badge-free" style={{ marginBottom: 6 }}>
                    {resolvedActivePaper.paperCode} · {resolvedActivePaper.seriesTag} · {resolvedActivePaper.totalMarks} Marks
                  </span>
                  <h2 style={{ margin: 0 }}>{resolvedActivePaper.title}</h2>
                  <small style={{ color: "var(--nu-ink-muted)" }}>
                    {(resolvedActivePaper.sectionA || []).length} Section A MCQs · {(resolvedActivePaper.questions || []).length} Sections B &amp; C Essays · {resolvedActivePaper.duration} minutes
                  </small>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="nu-btn nu-btn-primary"
                    style={{ background: NAVY_TEXT, borderColor: NAVY_TEXT }}
                    onClick={() => handleDownloadPdf(activeEssayPaper, true)}
                  >
                    <Download size={14} /> Download Paper + Answers (.pdf)
                  </button>
                  <button
                    type="button"
                    className="nu-btn nu-btn-outline"
                    onClick={() => handleDownloadPdf(activeEssayPaper, false)}
                  >
                    <Download size={14} /> Questions Only (.pdf)
                  </button>
                  <button type="button" className="nu-btn nu-btn-outline" onClick={() => toggleAllRubrics(true)}>
                    <Eye size={14} /> Reveal All Answers
                  </button>
                  <button type="button" className="nu-btn nu-btn-outline" onClick={() => toggleAllRubrics(false)}>
                    <EyeOff size={14} /> Hide Answers
                  </button>
                  <button type="button" className="nu-btn nu-btn-outline" onClick={() => { setActiveEssayPaper(null); setTimerRunning(false); navigate("/mock-exams"); }}>
                    Back to {rawPapers.length} Papers
                  </button>
                  <StudyShareBar
                    compact
                    path={`/mock-exams/${resolvedActivePaper.id}`}
                    label="Share Paper"
                    shareText={`Revise ${resolvedActivePaper.title} (${resolvedActivePaper.paperCode}) with marking guide PDF on Nursing Uganda:`}
                  />
                </div>
              </div>

              {/* Section A: Objective A-D Block */}
              {(resolvedActivePaper.sectionA || []).length > 0 && (() => {
                const secA = resolvedActivePaper.sectionA;
                const answeredSecA = secA.filter((q) => sectionAAnswers[q.id] !== undefined).length;
                const correctSecA = secA.filter((q) => sectionAAnswers[q.id] === Number(q.answerIndex)).length;
                const pctSecA = secA.length ? Math.round((correctSecA / secA.length) * 100) : 0;
                const passedSecA = pctSecA >= 60;

                return (
                <section style={{ marginBottom: 28 }}>
                  {/* Sticky Exam Status & Timer Bar */}
                  <div
                    style={{
                      position: "sticky",
                      top: 68,
                      zIndex: 20,
                      marginBottom: 16,
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.96)",
                      backdropFilter: "blur(6px)",
                      border: "1px solid var(--nu-border)",
                      boxShadow: "0 4px 14px rgba(15,23,42,0.06)",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontWeight: 800,
                          fontSize: "0.84rem",
                          background: secondsLeft <= 60 ? WRONG_BADGE_BG : secondsLeft <= 300 ? "#FEF3C7" : NAVY_BG,
                          color: secondsLeft <= 60 ? WRONG_TEXT : secondsLeft <= 300 ? "#92400E" : NAVY_TEXT
                        }}
                      >
                        <Clock size={14} /> {formatTimer(secondsLeft)}
                      </span>
                      {!showSectionAKey && (
                        <button
                          type="button"
                          onClick={() => setTimerRunning((v) => !v)}
                          className="nu-btn nu-btn-outline"
                          style={{ padding: "4px 10px", fontSize: "0.76rem", minHeight: 0 }}
                        >
                          {timerRunning ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
                        </button>
                      )}
                      <div style={{ fontSize: "0.82rem", color: "#334155", fontWeight: 600 }}>
                        Answered <strong>{answeredSecA}</strong> / {secA.length}
                      </div>
                      <div style={{ width: 96, height: 6, background: "#e2e8f0", borderRadius: 999, overflow: "hidden" }}>
                        <div style={{ width: `${secA.length ? Math.round((answeredSecA / secA.length) * 100) : 0}%`, height: "100%", background: "var(--nu-purple)" }} />
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      {showSectionAKey && answeredSecA > 0 && secA.length - correctSecA > 0 && (
                        <button
                          type="button"
                          onClick={() => setMissedOnlyPaper((v) => !v)}
                          className={`nu-btn ${missedOnlyPaper ? "nu-btn-primary" : "nu-btn-outline"}`}
                          style={{ fontSize: "0.78rem", padding: "5px 10px", minHeight: 0 }}
                        >
                          {missedOnlyPaper ? "Show All" : `Missed Only (${secA.length - correctSecA})`}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`nu-btn ${showSectionAKey ? "nu-btn-outline" : "nu-btn-primary"}`}
                        style={{ fontSize: "0.82rem", padding: "6px 12px", minHeight: 0 }}
                        onClick={() => gradePaperSectionA(secA)}
                      >
                        {showSectionAKey ? <EyeOff size={14} /> : <CheckCircle2 size={14} />}
                        {showSectionAKey ? "Hide Section A Answers" : "Check & Grade Section A"}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                    <div>
                      <h3 style={{ margin: 0, color: "#0f172a" }}>
                        Section A | Objective Questions ({secA.length} Marks)
                      </h3>
                      {!showSectionAKey && (
                        <small style={{ color: "#64748b" }}>
                          Draft answers auto-save locally · Select an option, then grade to see green/red feedback
                        </small>
                      )}
                    </div>
                  </div>

                  {showSectionAKey && (
                    <div
                      style={{
                        marginBottom: 14,
                        padding: "12px 16px",
                        borderRadius: 10,
                        border: `1.5px solid ${answeredSecA === 0 ? "#cbd5e1" : passedSecA ? CORRECT_BORDER : WRONG_BORDER}`,
                        background: answeredSecA === 0 ? "#f8fafc" : passedSecA ? CORRECT_BG : WRONG_BG,
                        color: answeredSecA === 0 ? "#0f172a" : passedSecA ? CORRECT_TEXT : WRONG_TEXT,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.9rem", fontWeight: 700 }}>
                        {answeredSecA === 0 ? (
                          <Eye size={16} color="#475569" />
                        ) : passedSecA ? (
                          <CheckCircle2 size={17} color={CORRECT_BORDER} />
                        ) : (
                          <XCircle size={17} color={WRONG_BORDER} />
                        )}
                        <span>
                          {answeredSecA === 0
                            ? `Showing Answer Key for all ${secA.length} questions`
                            : `Section A Score: ${correctSecA} / ${secA.length} (${pctSecA}%) · ${passedSecA ? "Pass" : "Needs Review"}`}
                        </span>
                      </div>
                      {answeredSecA > 0 && (
                        <div style={{ display: "flex", gap: 8, fontSize: "0.78rem", fontWeight: 700, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ padding: "2px 9px", borderRadius: 999, background: CORRECT_BADGE_BG, color: CORRECT_TEXT }}>
                            {correctSecA} Correct
                          </span>
                          <span style={{ padding: "2px 9px", borderRadius: 999, background: WRONG_BADGE_BG, color: WRONG_TEXT }}>
                            {answeredSecA - correctSecA} Incorrect
                          </span>
                          {correctSecA < secA.length && (
                            <Link
                              to={`/topics?q=${encodeURIComponent(resolvedActivePaper.subject || resolvedActivePaper.title)}`}
                              className="nu-btn nu-btn-outline"
                              style={{ fontSize: "0.76rem", padding: "3px 10px", minHeight: 0, background: "#fff" }}
                            >
                              <BookOpen size={13} /> Review {resolvedActivePaper.subject || "Topic"} Notes
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: "grid", gap: 14 }}>
                    {secA.map((q, qi) => {
                      const chosen = sectionAAnswers[q.id];
                      const hasChosen = chosen !== undefined;
                      const userIsCorrect = showSectionAKey && hasChosen && chosen === Number(q.answerIndex);
                      const userIsWrong = showSectionAKey && hasChosen && chosen !== Number(q.answerIndex);
                      if (showSectionAKey && missedOnlyPaper && userIsCorrect) return null;

                      return (
                        <div
                          key={q.id}
                          style={{
                            border: `1.5px solid ${userIsCorrect ? "#86EFAC" : userIsWrong ? "#FCA5A5" : "#e2e8f0"}`,
                            borderRadius: 10,
                            padding: 16,
                            background: "#fff"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
                            <div style={{ fontWeight: 700, color: "#111827", fontSize: "0.96rem", lineHeight: 1.5 }}>
                              {qi + 1}. {q.prompt}
                            </div>
                            {showSectionAKey && hasChosen && (
                              <span
                                style={{
                                  flexShrink: 0,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  padding: "3px 9px",
                                  borderRadius: 999,
                                  fontSize: "0.74rem",
                                  fontWeight: 700,
                                  background: userIsCorrect ? CORRECT_BADGE_BG : WRONG_BADGE_BG,
                                  color: userIsCorrect ? CORRECT_TEXT : WRONG_TEXT
                                }}
                              >
                                {userIsCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                                {userIsCorrect ? "Correct" : "Incorrect"}
                              </span>
                            )}
                          </div>
                          <div style={{ display: "grid", gap: 7 }}>
                            {(q.options || []).map((opt, oi) => {
                              const isSel = chosen === oi;
                              const isRight = showSectionAKey && oi === Number(q.answerIndex);
                              const isWrong = showSectionAKey && isSel && oi !== Number(q.answerIndex);
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  onClick={() => setSectionAAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                                  style={{
                                    textAlign: "left",
                                    padding: "10px 12px",
                                    borderRadius: 8,
                                    border: isRight
                                      ? `2px solid ${CORRECT_BORDER}`
                                      : isWrong
                                        ? `2px solid ${WRONG_BORDER}`
                                        : isSel
                                          ? "2px solid var(--nu-purple)"
                                          : "1px solid #e2e8f0",
                                    background: isRight ? CORRECT_BG : isWrong ? WRONG_BG : isSel ? "#FAF5FF" : "#fff",
                                    color: isRight ? CORRECT_TEXT : isWrong ? WRONG_TEXT : "#1f2937",
                                    fontWeight: isRight || isWrong || isSel ? 600 : 400,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 10,
                                    cursor: "pointer"
                                  }}
                                >
                                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <strong>{String.fromCharCode(65 + oi)}.</strong>
                                    <span>{opt}</span>
                                  </span>
                                  {isRight && (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: CORRECT_TEXT, flexShrink: 0 }}>
                                      <CheckCircle2 size={15} color={CORRECT_BORDER} /> Correct
                                    </span>
                                  )}
                                  {isWrong && (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: WRONG_TEXT, flexShrink: 0 }}>
                                      <XCircle size={15} color={WRONG_BORDER} /> Your Choice
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {showSectionAKey && (
                            <div
                              style={{
                                marginTop: 10,
                                padding: "10px 14px",
                                borderRadius: 8,
                                background: userIsWrong ? WRONG_BG : CORRECT_BG,
                                borderLeft: `4px solid ${userIsWrong ? WRONG_BORDER : CORRECT_BORDER}`,
                                color: userIsWrong ? WRONG_TEXT : CORRECT_TEXT,
                                fontSize: "0.88rem",
                                lineHeight: 1.55,
                                display: "flex",
                                alignItems: "flex-start",
                                gap: 8
                              }}
                            >
                              {userIsWrong ? (
                                <XCircle size={16} color={WRONG_BORDER} style={{ marginTop: 2, flexShrink: 0 }} />
                              ) : (
                                <CheckCircle2 size={16} color={CORRECT_BORDER} style={{ marginTop: 2, flexShrink: 0 }} />
                              )}
                              <div>
                                <strong>Answer ({String.fromCharCode(65 + Number(q.answerIndex))}):</strong>{" "}
                                {q.explanation || q.options?.[Number(q.answerIndex)]}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
                );
              })()}

              {/* Sections B & C Essays */}
              <div style={{ display: "grid", gap: 22 }}>
                {(resolvedActivePaper.questions || []).map((q, qi) => {
                  const isRevealed = Boolean(revealedEssays[q.id]);
                  const draft = essayDrafts[q.id] || "";
                  const draftWords = draft.trim() ? draft.trim().split(/\s+/).length : 0;

                  return (
                    <article
                      key={q.id}
                      style={{
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        padding: "22px 24px",
                        background: "#ffffff",
                        boxShadow: "0 1px 4px rgba(15,23,42,0.04)"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                        <span style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#475569" }}>
                          Question {qi + 1} · {q.section}
                        </span>
                        <span style={{ padding: "3px 10px", borderRadius: 999, background: "#fef3c7", color: "#78350f", fontSize: "0.78rem", fontWeight: 700 }}>
                          {q.marks} Marks · {q.topic}
                        </span>
                      </div>

                      <div style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a", lineHeight: 1.6, whiteSpace: "pre-line", marginBottom: 14 }}>
                        {q.prompt}
                      </div>

                      <div style={{ marginBottom: 14 }}>
                        <label
                          htmlFor={`essay-draft-${q.id}`}
                          style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", fontWeight: 600, color: "#64748b", marginBottom: 6 }}
                        >
                          <span>Practice Response Sheet (Optional | outline points before checking marking guide)</span>
                          <span>{draftWords} words</span>
                        </label>
                        <textarea
                          id={`essay-draft-${q.id}`}
                          rows={4}
                          value={draft}
                          onChange={(e) => setEssayDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Outline your points for (a), (b), (c) here..."
                          style={{
                            width: "100%",
                            padding: "10px 12px",
                            borderRadius: 8,
                            border: "1px solid #cbd5e1",
                            fontFamily: "inherit",
                            fontSize: "0.9rem",
                            lineHeight: 1.55,
                            resize: "vertical"
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        className={`nu-btn ${isRevealed ? "nu-btn-outline" : "nu-btn-primary"}`}
                        onClick={() => setRevealedEssays((prev) => ({ ...prev, [q.id]: !isRevealed }))}
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff size={15} /> Hide Marking Guide &amp; Sample Essay
                          </>
                        ) : (
                          <>
                            <Eye size={15} /> Show Marking Guide &amp; Model Answer
                          </>
                        )}
                      </button>

                      {isRevealed && <EssayAnswerPanel question={q} />}
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: 820, margin: "0 auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid var(--nu-border)" }}>
                <div>
                  <h2 style={{ margin: 0 }}>{activeExam.title}</h2>
                  <small style={{ color: "var(--nu-ink-muted)" }}>{examQuestions.length} questions · {activeExam.duration} minutes</small>
                </div>
                <button type="button" className="nu-btn nu-btn-outline" onClick={() => { setActiveExam(null); setTimerRunning(false); setSearchParams({ mode: "mcq" }); }}>
                  Exit Exam
                </button>
              </div>

              {/* Sticky Drill Status & Timer Bar */}
              {(() => {
                const answeredDrill = Object.keys(answers).length;
                return (
                  <div
                    style={{
                      position: "sticky",
                      top: 68,
                      zIndex: 20,
                      marginBottom: 18,
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.96)",
                      backdropFilter: "blur(6px)",
                      border: "1px solid var(--nu-border)",
                      boxShadow: "0 4px 14px rgba(15,23,42,0.06)",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontWeight: 800,
                          fontSize: "0.84rem",
                          background: secondsLeft <= 60 ? WRONG_BADGE_BG : secondsLeft <= 300 ? "#FEF3C7" : NAVY_BG,
                          color: secondsLeft <= 60 ? WRONG_TEXT : secondsLeft <= 300 ? "#92400E" : NAVY_TEXT
                        }}
                      >
                        <Clock size={14} /> {formatTimer(secondsLeft)}
                      </span>
                      {!submitted && (
                        <button
                          type="button"
                          onClick={() => setTimerRunning((v) => !v)}
                          className="nu-btn nu-btn-outline"
                          style={{ padding: "4px 10px", fontSize: "0.76rem", minHeight: 0 }}
                        >
                          {timerRunning ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
                        </button>
                      )}
                      <div style={{ fontSize: "0.82rem", color: "#334155", fontWeight: 600 }}>
                        Answered <strong>{answeredDrill}</strong> / {examQuestions.length}
                      </div>
                      <div style={{ width: 96, height: 6, background: "#e2e8f0", borderRadius: 999, overflow: "hidden" }}>
                        <div style={{ width: `${examQuestions.length ? Math.round((answeredDrill / examQuestions.length) * 100) : 0}%`, height: "100%", background: "var(--nu-purple)" }} />
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {!submitted ? (
                        <button
                          type="button"
                          className="nu-btn nu-btn-primary"
                          style={{ fontSize: "0.82rem", padding: "6px 14px", minHeight: 0 }}
                          onClick={gradeActiveExam}
                        >
                          Submit &amp; Grade
                        </button>
                      ) : examQuestions.length - score > 0 && (
                        <button
                          type="button"
                          onClick={() => setMissedOnlyDrill((v) => !v)}
                          className={`nu-btn ${missedOnlyDrill ? "nu-btn-primary" : "nu-btn-outline"}`}
                          style={{ fontSize: "0.78rem", padding: "5px 10px", minHeight: 0 }}
                        >
                          {missedOnlyDrill ? "Show All" : `Missed Only (${examQuestions.length - score})`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {submitted && (() => {
                const pct = examQuestions.length ? Math.round((score / examQuestions.length) * 100) : 0;
                const passed = pct >= 60;
                return (
                <div
                  style={{
                    padding: 20,
                    background: passed ? CORRECT_BG : WRONG_BG,
                    border: `1.5px solid ${passed ? CORRECT_BORDER : WRONG_BORDER}`,
                    color: passed ? CORRECT_TEXT : WRONG_TEXT,
                    marginBottom: 24,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                    borderRadius: 10
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {passed ? <CheckCircle2 size={20} color={CORRECT_BORDER} /> : <XCircle size={20} color={WRONG_BORDER} />}
                      <strong style={{ fontSize: "1.2rem" }}>
                        Score: {score} / {examQuestions.length} ({pct}%) · {passed ? "Pass" : "Needs Review"}
                      </strong>
                    </div>
                    <div style={{ fontSize: "0.88rem", marginTop: 4 }}>
                      {score} correct (green) · {examQuestions.length - score} incorrect/unanswered (red). Review each rationale below.
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {score < examQuestions.length && (
                      <Link
                        to="/topics"
                        className="nu-btn nu-btn-outline"
                        style={{ background: "#fff" }}
                      >
                        <BookOpen size={15} /> Review Study Topics
                      </Link>
                    )}
                    <button
                      type="button"
                      className="nu-btn nu-btn-primary"
                      onClick={() => {
                        writeMockDraft(`exam:${activeExam.id}`, null);
                        setAnswers({});
                        setSubmitted(false);
                        setMissedOnlyDrill(false);
                        setSecondsLeft((activeExam.duration || 60) * 60);
                        setTimerRunning(true);
                      }}
                    >
                      <RotateCcw size={15} /> Retry Paper
                    </button>
                  </div>
                </div>
                );
              })()}

              <div style={{ display: "grid", gap: 18 }}>
                {examQuestions.map((q, qi) => {
                  const chosen = answers[qi];
                  const userIsCorrect = submitted && chosen === q.answerIndex;
                  const userIsWrong = submitted && chosen !== q.answerIndex;
                  if (submitted && missedOnlyDrill && userIsCorrect) return null;
                  return (
                    <div
                      key={q.id}
                      style={{
                        border: `1.5px solid ${userIsCorrect ? "#86EFAC" : userIsWrong ? "#FCA5A5" : "var(--nu-border)"}`,
                        padding: 18,
                        background: "#fff",
                        borderRadius: 10
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
                        <strong style={{ display: "block", color: "#0f172a" }}>
                          {qi + 1}. {q.prompt}
                        </strong>
                        {submitted && (
                          <span
                            style={{
                              flexShrink: 0,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "3px 9px",
                              borderRadius: 999,
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              background: userIsCorrect ? CORRECT_BADGE_BG : WRONG_BADGE_BG,
                              color: userIsCorrect ? CORRECT_TEXT : WRONG_TEXT
                            }}
                          >
                            {userIsCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                            {userIsCorrect ? "Correct" : "Incorrect"}
                          </span>
                        )}
                      </div>
                      <div style={{ display: "grid", gap: 8 }}>
                        {q.options.map((opt, oi) => {
                          const isSelected = chosen === oi;
                          const isRight = submitted && oi === q.answerIndex;
                          const isWrong = submitted && isSelected && oi !== q.answerIndex;
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={submitted}
                              onClick={() => setAnswers((p) => ({ ...p, [qi]: oi }))}
                              style={{
                                textAlign: "left",
                                padding: "10px 12px",
                                borderRadius: 8,
                                border: isRight
                                  ? `2px solid ${CORRECT_BORDER}`
                                  : isWrong
                                    ? `2px solid ${WRONG_BORDER}`
                                    : isSelected
                                      ? "2px solid var(--nu-purple)"
                                      : "1px solid var(--nu-border)",
                                background: isRight ? CORRECT_BG : isWrong ? WRONG_BG : isSelected ? "#FAF5FF" : "#fff",
                                color: isRight ? CORRECT_TEXT : isWrong ? WRONG_TEXT : "#1f2937",
                                fontWeight: isRight || isWrong || isSelected ? 600 : 400,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                cursor: submitted ? "default" : "pointer"
                              }}
                            >
                              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <strong style={{ minWidth: 20 }}>{String.fromCharCode(65 + oi)}.</strong>
                                <span>{opt}</span>
                              </span>
                              {isRight && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: CORRECT_TEXT, flexShrink: 0 }}>
                                  <CheckCircle2 size={15} color={CORRECT_BORDER} /> Correct
                                </span>
                              )}
                              {isWrong && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: WRONG_TEXT, flexShrink: 0 }}>
                                  <XCircle size={15} color={WRONG_BORDER} /> Your Choice
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: "10px 12px",
                            borderRadius: 8,
                            background: userIsCorrect ? CORRECT_BG : WRONG_BG,
                            color: userIsCorrect ? CORRECT_TEXT : WRONG_TEXT,
                            borderLeft: `4px solid ${userIsCorrect ? CORRECT_BORDER : WRONG_BORDER}`,
                            fontSize: "0.88rem",
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 8,
                            lineHeight: 1.5
                          }}
                        >
                          {userIsCorrect ? (
                            <CheckCircle2 size={16} color={CORRECT_BORDER} style={{ marginTop: 2, flexShrink: 0 }} />
                          ) : (
                            <XCircle size={16} color={WRONG_BORDER} style={{ marginTop: 2, flexShrink: 0 }} />
                          )}
                          <span>
                            <strong>Answer ({String.fromCharCode(65 + Number(q.answerIndex))}):</strong> {q.explanation}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submitted && (
                <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
                  <button
                    type="button"
                    className="nu-btn nu-btn-primary nu-btn-lg"
                    onClick={gradeActiveExam}
                  >
                    Submit &amp; Grade Exam
                  </button>
                  <Link to="/courses" className="nu-btn nu-btn-outline nu-btn-lg">
                    <ShoppingCart size={16} /> Browse Study Units
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
        </>
      )}
    </main>
  );
}
