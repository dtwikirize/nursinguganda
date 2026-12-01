import React, { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, ClipboardCheck, Sparkles } from "lucide-react";

/**
 * Renders inline **bold** segments cleanly without exposing raw markdown asterisks.
 */
function InlineFormattedText({ text }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((seg, i) => {
        if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
          return <strong key={i} style={{ color: "#0f172a" }}>{seg.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={i}>{seg}</React.Fragment>;
      })}
    </>
  );
}

/**
 * Formats plain-text model answers (paragraphs, numbered lines, "- " bullets)
 * into clean, scannable typography rather than a dense pre-line wall of text.
 */
function FormattedAnswerBody({ text }) {
  const blocks = useMemo(() => {
    const raw = String(text || "").trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n/);
    const out = [];
    let listBuf = null;

    const flushList = () => {
      if (listBuf && listBuf.items.length > 0) {
        out.push(listBuf);
      }
      listBuf = null;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }
      const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
      if (bulletMatch) {
        const ordered = /^\d+[.)]\s+/.test(line);
        if (!listBuf || listBuf.ordered !== ordered) {
          flushList();
          listBuf = { type: "list", ordered, items: [] };
        }
        listBuf.items.push(bulletMatch[1]);
      } else {
        flushList();
        out.push({ type: "para", text: line });
      }
    }
    flushList();
    return out;
  }, [text]);

  return (
    <div style={{ display: "grid", gap: 10, fontSize: "0.94rem", lineHeight: 1.7, color: "#1e293b" }}>
      {blocks.map((blk, idx) => {
        if (blk.type === "list") {
          const Tag = blk.ordered ? "ol" : "ul";
          return (
            <Tag
              key={idx}
              style={{
                margin: "2px 0",
                paddingLeft: 20,
                display: "grid",
                gap: 6
              }}
            >
              {blk.items.map((item, ii) => {
                const colonIdx = item.indexOf(":");
                const hasLead = colonIdx > 0 && colonIdx <= 42;
                return (
                  <li key={ii} style={{ paddingLeft: 2 }}>
                    {hasLead ? (
                      <>
                        <strong style={{ color: "#0f172a" }}>{item.slice(0, colonIdx + 1).replace(/\*\*/g, "")}</strong>
                        <InlineFormattedText text={item.slice(colonIdx + 1)} />
                      </>
                    ) : (
                      <InlineFormattedText text={item} />
                    )}
                  </li>
                );
              })}
            </Tag>
          );
        }
        return (
          <p key={idx} style={{ margin: 0 }}>
            <InlineFormattedText text={blk.text} />
          </p>
        );
      })}
    </div>
  );
}

/**
 * Fallback parser when an essay has flat markingPoints / modelAnswer without `parts`.
 */
function derivePartsFallback(q) {
  if (Array.isArray(q.parts) && q.parts.length > 0) {
    return q.parts;
  }
  const points = (q.markingPoints || []).map((pt) => {
    const m = String(pt).match(/\((\d+(?:\.\d+)?\s*marks?)\)/i);
    return {
      marks: m ? m[1] : "",
      point: String(pt).replace(/\s*\(\d+(?:\.\d+)?\s*marks?\)\.?/gi, "").trim()
    };
  });
  return [
    {
      label: "Full Answer",
      title: q.topic || "Structured Clinical Response",
      marks: q.marks,
      markingPoints: points,
      modelAnswer: q.modelAnswer || ""
    }
  ];
}

/**
 * Renders an organized, part-by-part UNMEB essay marking guide and humanized
 * model answer with an interactive self-check rubric.
 */
export default function EssayAnswerPanel({ question }) {
  const parts = useMemo(() => derivePartsFallback(question), [question]);
  const [viewMode, setViewMode] = useState("both"); // "both" | "rubric" | "answer"
  const [checkedPts, setCheckedPts] = useState({});

  const totalChecklistItems = useMemo(
    () => parts.reduce((acc, p) => acc + (p.markingPoints || []).length, 0),
    [parts]
  );
  const checkedCount = useMemo(
    () => Object.values(checkedPts).filter(Boolean).length,
    [checkedPts]
  );

  const togglePoint = (key) => {
    setCheckedPts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      style={{
        marginTop: 18,
        borderRadius: 12,
        border: "1px solid #cbd5e1",
        background: "#f8fafc",
        overflow: "hidden"
      }}
    >
      {/* Top Toolbar: Clear View Switcher & Self-Check Progress */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          padding: "12px 16px",
          background: "#ffffff",
          borderBottom: "1px solid #e2e8f0"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <BookOpen size={16} color="#0F2942" />
          <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
            Organized Guide &amp; Model Answer
          </strong>
          {totalChecklistItems > 0 && (
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 700,
                padding: "2px 9px",
                borderRadius: 999,
                background: checkedCount === totalChecklistItems && totalChecklistItems > 0 ? "#DCFCE7" : "#F1F5F9",
                color: checkedCount === totalChecklistItems && totalChecklistItems > 0 ? "#166534" : "#334155"
              }}
            >
              Self-check: {checkedCount}/{totalChecklistItems} points
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Answer display mode"
          style={{
            display: "inline-flex",
            background: "#f1f5f9",
            padding: 3,
            borderRadius: 8,
            gap: 2
          }}
        >
          {[
            { id: "both", label: "Full Guide" },
            { id: "rubric", label: "Marking Checklist" },
            { id: "answer", label: "Model Essay" }
          ].map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                style={{
                  border: 0,
                  borderRadius: 6,
                  padding: "5px 10px",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  background: active ? "#ffffff" : "transparent",
                  color: active ? "#0F2942" : "#475569",
                  boxShadow: active ? "0 1px 2px rgba(15, 23, 42, 0.08)" : "none"
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Part-by-Part Cards */}
      <div style={{ padding: 16, display: "grid", gap: 14 }}>
        {/* Opening Definition of Subject Matter (UNMEB Essay Standard) */}
        {viewMode !== "rubric" && question.subjectDefinition?.definition && (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #0F2942",
              borderRadius: 10,
              padding: "14px 18px"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 6
              }}
            >
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#0F2942"
                }}
              >
                Opening Definition · Start Your Essay Here
              </span>
              {question.subjectDefinition.term && (
                <span
                  style={{
                    fontSize: "0.73rem",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: "#F1F5F9",
                    color: "#334155"
                  }}
                >
                  {question.subjectDefinition.term}
                </span>
              )}
            </div>
            <p style={{ margin: 0, fontSize: "0.94rem", lineHeight: 1.68, color: "#1e293b" }}>
              <InlineFormattedText text={question.subjectDefinition.definition} />
            </p>
          </div>
        )}

        {parts.map((part, pIdx) => (
          <div
            key={pIdx}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
              padding: "16px 18px",
              display: "grid",
              gap: 14
            }}
          >
            {/* Sub-part Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                paddingBottom: 10,
                borderBottom: "1px solid #f1f5f9"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "3px 9px",
                    borderRadius: 6,
                    background: "#0F2942",
                    color: "#ffffff",
                    fontSize: "0.76rem",
                    fontWeight: 800
                  }}
                >
                  {part.label?.startsWith("Part") ? part.label : `Part ${part.label}`}
                </span>
                <strong style={{ fontSize: "0.96rem", color: "#0f172a" }}>{part.title}</strong>
              </div>
              {part.marks ? (
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    padding: "3px 9px",
                    borderRadius: 999,
                    background: "#F5F3FF",
                    color: "#6D28D9",
                    border: "1px solid #DDD6FE"
                  }}
                >
                  {part.marks} Marks
                </span>
              ) : null}
            </div>

            {/* Marking Scheme Checklist */}
            {(viewMode === "both" || viewMode === "rubric") &&
              Array.isArray(part.markingPoints) &&
              part.markingPoints.length > 0 && (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 8,
                    padding: "12px 14px"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: "0.76rem",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "#334155",
                      marginBottom: 8
                    }}
                  >
                    <ClipboardCheck size={14} color="#16A34A" />
                    <span>Examiner Mark Breakdown (tick points you covered)</span>
                  </div>

                  <div style={{ display: "grid", gap: 7 }}>
                    {part.markingPoints.map((mp, mIdx) => {
                      const key = `${pIdx}-${mIdx}`;
                      const checked = Boolean(checkedPts[key]);
                      return (
                        <label
                          key={key}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 9,
                            padding: "7px 10px",
                            borderRadius: 7,
                            cursor: "pointer",
                            background: checked ? "#ECFDF5" : "#ffffff",
                            border: `1px solid ${checked ? "#86EFAC" : "#e2e8f0"}`,
                            transition: "background 0.12s, border-color 0.12s"
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePoint(key)}
                            style={{ marginTop: 3, accentColor: "#16A34A", cursor: "pointer" }}
                          />
                          <span style={{ flex: 1, fontSize: "0.88rem", lineHeight: 1.5, color: checked ? "#14532D" : "#1e293b" }}>
                            {mp.point}
                          </span>
                          {mp.marks && (
                            <span
                              style={{
                                flexShrink: 0,
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                padding: "2px 7px",
                                borderRadius: 999,
                                background: checked ? "#DCFCE7" : "#F1F5F9",
                                color: checked ? "#166534" : "#475569"
                              }}
                            >
                              {mp.marks}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Humanized Model Answer */}
            {(viewMode === "both" || viewMode === "answer") && part.modelAnswer && (
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: "0.76rem",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#0F2942",
                    marginBottom: 8
                  }}
                >
                  <CheckCircle2 size={14} color="#16A34A" />
                  <span>Model Written Answer</span>
                </div>
                <FormattedAnswerBody text={part.modelAnswer} />
              </div>
            )}
          </div>
        ))}

        {/* Examiner Tip */}
        {question.examinerTip && (
          <div
            style={{
              padding: "12px 15px",
              borderRadius: 9,
              background: "#FFFBEB",
              border: "1px solid #FDE68A",
              color: "#78350F",
              fontSize: "0.88rem",
              lineHeight: 1.55,
              display: "flex",
              gap: 9,
              alignItems: "flex-start"
            }}
          >
            <Sparkles size={16} style={{ marginTop: 2, flexShrink: 0, color: "#D97706" }} />
            <div>
              <strong>Examiner&apos;s Note:</strong> {question.examinerTip}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
