import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2, ClipboardCheck, Download, Eye, EyeOff, RotateCcw } from "lucide-react";
import ReferencesBox from "./ReferencesBox";
import { useApp } from "../context/AppContext";
import { COUNTRY_META } from "../data/countryCurricula";
import { downloadPastPaperPdf } from "../utils/pdfExport";

/**
 * Reusable interactive Past & Practice Exam suite scoped strictly to one country
 * (`uk`, `usa`, `canada`, `australia`, `gulf`, `kenya`, `tanzania`), reading
 * `/assets/data/country-exams/<countryKey>.json`.
 */
export default function CountryPastExamsPanel({ countryKey, countryName, examBadge }) {
  const { requireAuthForDownload } = useApp();
  const [suite, setSuite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activePaperId, setActivePaperId] = useState("");
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [revealedEssays, setRevealedEssays] = useState({});

  useEffect(() => {
    if (!countryKey || countryKey === "uganda") {
      setSuite(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setAnswers({});
    setSubmitted(false);
    setRevealedEssays({});
    fetch(`/assets/data/country-exams/${countryKey}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        setSuite(json);
        setActivePaperId(json?.papers?.[0]?.id || "");
      })
      .catch(() => {
        if (active) setSuite(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [countryKey]);

  if (loading) {
    return (
      <div className="nu-udemy-box" style={{ padding: 24 }}>
        Loading {countryName} Past &amp; Licensure Practice Papers...
      </div>
    );
  }

  if (!suite?.papers?.length) return null;

  const activePaper = suite.papers.find((p) => p.id === activePaperId) || suite.papers[0];
  const mcqs = activePaper?.mcqs || [];
  const structuredPrompts = activePaper?.structuredPrompts || [];
  const score = mcqs.reduce((acc, q) => (answers[q.id] === q.answerIndex ? acc + 1 : acc), 0);
  const pct = mcqs.length > 0 ? Math.round((score / mcqs.length) * 100) : 0;
  const passBar = activePaper?.passMarkPct || 70;

  const exportPaperPdf = (includeAnswers) => {
    if (!activePaper) return;
    if (!requireAuthForDownload(activePaper.title || `${countryName} Past Paper PDF`)) return;
    downloadPastPaperPdf(
      {
        paperCode: activePaper.paperCode,
        programmeLabel: `${countryName} Nursing Licensure`,
        seriesTag: activePaper.examFormat,
        archiveBanner: `NURSING UGANDA  |  ${countryName.toUpperCase()} LICENSURE PAST PAPER`,
        title: activePaper.title,
        duration: activePaper.durationMinutes || 60,
        totalMarks: mcqs.length + structuredPrompts.length * 15,
        sectionA: mcqs.map((q) => ({
          prompt: q.prompt,
          options: q.options || [],
          answerIndex: q.answerIndex,
          explanation: q.rationale || ""
        })),
        questions: structuredPrompts.map((sp, i) => ({
          section: "Clinical Scenario",
          marks: 15,
          topic: `${countryName} Case ${i + 1}`,
          prompt: sp.prompt,
          markingPoints: sp.rubricPoints || []
        }))
      },
      { includeAnswers }
    );
  };

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {/* Suite Header & Paper Selector */}
      <div className="nu-udemy-box" style={{ padding: 24 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--nu-purple-text)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
              {suite.authority || examBadge} · Country Past &amp; Licensure Suite
            </div>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.28rem", color: "#1c1d1f" }}>
              {countryName} Licensing Past &amp; Practice Papers ({suite.papers.length} Papers)
            </h2>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#6a6f73", lineHeight: 1.5 }}>
              {suite.overview}
            </p>
          </div>
          <span style={{ padding: "5px 10px", borderRadius: 4, background: "#f7f9fa", border: "1px solid #d1d7dc", fontSize: "0.76rem", fontWeight: 700, color: "#1c1d1f" }}>
            {suite.unitStandard}
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {suite.papers.map((p) => {
            const selected = p.id === activePaper.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePaperId(p.id);
                  setAnswers({});
                  setSubmitted(false);
                  setRevealedEssays({});
                }}
                style={{
                  textAlign: "left",
                  padding: 15,
                  borderRadius: 6,
                  border: `1px solid ${selected ? "#1c1d1f" : "#d1d7dc"}`,
                  borderBottom: selected ? "3px solid var(--nu-purple-text)" : "1px solid #d1d7dc",
                  background: selected ? "#f7f9fa" : "#ffffff",
                  cursor: "pointer"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.74rem", fontWeight: 700, color: selected ? "var(--nu-purple-text)" : "#6a6f73", marginBottom: 4 }}>
                  <span>{p.paperCode}</span>
                  <span>{p.mcqs?.length || 0} MCQs{p.structuredPrompts?.length ? ` + ${p.structuredPrompts.length} Scenarios` : ""}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "#1c1d1f", lineHeight: 1.35, marginBottom: 4 }}>
                  {p.title}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#6a6f73" }}>
                  {p.durationMinutes} mins · Pass target {p.passMarkPct || 70}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Paper Practice Sheet */}
      <div className="nu-udemy-box" style={{ padding: 24 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, paddingBottom: 14, borderBottom: "1px solid #e8ecef", marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--nu-purple-text)", textTransform: "uppercase" }}>
              {activePaper.paperCode} · {activePaper.examFormat}
            </div>
            <h3 style={{ margin: "4px 0 2px", fontSize: "1.14rem", color: "#1c1d1f" }}>{activePaper.title}</h3>
            <div style={{ fontSize: "0.82rem", color: "#6a6f73" }}>{activePaper.instructions}</div>
          </div>

          {submitted ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ padding: "6px 12px", borderRadius: 4, background: pct >= passBar ? "#15803d" : "#b91c1c", color: "#ffffff", fontWeight: 800, fontSize: "0.84rem" }}>
                Score: {score}/{mcqs.length} ({pct}%) {pct >= passBar ? "· PASS" : `· Review (<${passBar}%)`}
              </span>
              <button type="button" onClick={() => exportPaperPdf(true)} className="nu-btn nu-btn-outline" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                <Download size={14} /> PDF + Answers
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => exportPaperPdf(false)} className="nu-btn nu-btn-outline" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                <Download size={14} /> Practice PDF
              </button>
              <button type="button" onClick={() => exportPaperPdf(true)} className="nu-btn nu-btn-outline" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                <Download size={14} /> PDF + Key
              </button>
            </div>
          )}
        </div>

        {/* Section A: MCQs */}
        <div style={{ display: "grid", gap: 14 }}>
          {mcqs.map((q, idx) => (
            <div key={q.id} style={{ border: "1px solid #d1d7dc", borderRadius: 6, padding: 16, background: "#ffffff" }}>
              <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#6a6f73", marginBottom: 5 }}>
                Question {idx + 1} {q.domain ? `· ${q.domain}` : ""}
              </div>
              <strong style={{ display: "block", marginBottom: 10, color: "#1c1d1f", lineHeight: 1.48 }}>
                {q.prompt}
              </strong>
              <div style={{ display: "grid", gap: 8 }}>
                {(q.options || []).map((opt, oi) => {
                  const chosen = answers[q.id] === oi;
                  const isRight = submitted && q.answerIndex === oi;
                  const isWrong = submitted && chosen && q.answerIndex !== oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      style={{
                        textAlign: "left",
                        padding: "10px 12px",
                        borderRadius: 4,
                        border: `1.5px solid ${isRight ? "#15803d" : isWrong ? "#b91c1c" : chosen ? "var(--nu-purple-text)" : "#d1d7dc"}`,
                        background: isRight ? "#f0fdf4" : isWrong ? "#fef2f2" : chosen ? "#f7f9fa" : "#ffffff",
                        color: "#1c1d1f",
                        fontWeight: chosen || isRight ? 700 : 500,
                        cursor: submitted ? "default" : "pointer"
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && q.rationale && (
                <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 4, background: "#f7f9fa", borderLeft: "3px solid var(--nu-purple-text)", fontSize: "0.84rem", color: "#2d2f31", lineHeight: 1.5 }}>
                  <strong>Rationale:</strong> {q.rationale}
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
          {!submitted ? (
            <button
              type="button"
              onClick={() => setSubmitted(true)}
              className="nu-btn nu-btn-primary"
            >
              <CheckCircle2 size={16} /> Submit Paper &amp; Grade
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
              className="nu-btn nu-btn-outline"
            >
              <RotateCcw size={15} /> Retake Paper
            </button>
          )}
        </div>

        {submitted && score < mcqs.length && (() => {
          const missedDomains = Array.from(
            new Set(
              mcqs
                .filter((q) => answers[q.id] !== q.answerIndex)
                .map((q) => q.domain)
                .filter(Boolean)
            )
          );
          const countryRoute = COUNTRY_META[countryKey]?.route || "/topics";
          return (
            <div
              style={{
                marginTop: 16,
                padding: "14px 16px",
                borderRadius: 6,
                background: "#fffbeb",
                border: "1px solid #fde68a",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12
              }}
            >
              <div style={{ fontSize: "0.86rem", color: "#1c1d1f" }}>
                <strong>Weak-Area Remediation ({mcqs.length - score} missed):</strong>{" "}
                {missedDomains.length > 0
                  ? `Focus your revision on ${missedDomains.slice(0, 3).join(", ")}.`
                  : `Review the rationales above and revisit ${countryName || "your"} study topics.`}
              </div>
              <Link
                to={`${countryRoute}?tab=topics`}
                className="nu-btn nu-btn-outline"
                style={{ fontSize: "0.82rem", padding: "6px 12px" }}
              >
                <BookOpen size={14} /> Review {countryName || "Study"} Topics
              </Link>
            </div>
          );
        })()}

        {/* Section B: Country Structured Short-Essays / OSCE Prompts (when applicable) */}
        {structuredPrompts.length > 0 && (
          <div style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid #d1d7dc" }}>
            <h4 style={{ margin: "0 0 12px", fontSize: "1.02rem", color: "#1c1d1f", display: "flex", alignItems: "center", gap: 7 }}>
              <ClipboardCheck size={17} color="var(--nu-purple-text)" /> Structured Clinical Scenarios &amp; Marking Guide
            </h4>
            <div style={{ display: "grid", gap: 14 }}>
              {structuredPrompts.map((sp, sIdx) => {
                const open = Boolean(revealedEssays[sp.id]);
                return (
                  <div key={sp.id} style={{ border: "1px solid #d1d7dc", borderRadius: 6, padding: 16, background: "#f7f9fa" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--nu-purple-text)", marginBottom: 4 }}>
                      Scenario {sIdx + 1} · {sp.marksLabel || "15 Marks"}
                    </div>
                    <p style={{ margin: "0 0 12px", color: "#1c1d1f", fontWeight: 600, lineHeight: 1.5 }}>
                      {sp.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealedEssays((prev) => ({ ...prev, [sp.id]: !prev[sp.id] }))}
                      className="nu-btn nu-btn-outline"
                      style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                    >
                      {open ? <EyeOff size={14} /> : <Eye size={14} />} {open ? "Hide Marking Guide" : "Reveal Official Marking Guide"}
                    </button>
                    {open && (
                      <div style={{ marginTop: 12, padding: 14, background: "#ffffff", border: "1px solid #d1d7dc", borderLeft: "3px solid var(--nu-purple-text)", borderRadius: 4 }}>
                        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: "0.86rem", color: "#2d2f31", lineHeight: 1.5 }}>
                          {(sp.rubricPoints || []).map((pt, pi) => (
                            <li key={pi}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {Array.isArray(suite.references) && suite.references.length > 0 && (
        <ReferencesBox references={suite.references} heading={`${countryName} Licensing & Regulatory References`} />
      )}
    </div>
  );
}
