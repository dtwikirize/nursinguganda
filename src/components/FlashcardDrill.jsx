import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Sparkles,
  Stethoscope,
  X
} from "lucide-react";
import StudyShareBar from "./StudyShareBar";

function pickRandomDeck(source = [], count = 10) {
  const pool = [...source];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

function normalizeImg(rawPath) {
  const s = String(rawPath || "").replace(/^\//, "");
  return s ? `/${s}?v=20261124c` : "";
}

/**
 * Reusable 10-Card Interactive Flashcard Drill for OSCE Instruments & Medical Dictionary Terms.
 */
export default function FlashcardDrill({
  items = [],
  mode = "dictionary",
  title = "10-Card Flashcard Drill",
  sharePath = "/dictionary",
  onClose
}) {
  const [deckSeed, setDeckSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [grades, setGrades] = useState({}); // idx -> "known" | "review"

  const deck = useMemo(() => pickRandomDeck(items, 10), [items, deckSeed]);
  const total = deck.length;
  const current = deck[index] || null;

  const knownCount = Object.values(grades).filter((v) => v === "known").length;
  const reviewCount = Object.values(grades).filter((v) => v === "review").length;
  const completedAll = total > 0 && Object.keys(grades).length >= total;

  const restartNewDeck = () => {
    setDeckSeed((s) => s + 1);
    setIndex(0);
    setFlipped(false);
    setGrades({});
  };

  const goTo = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= total) return;
    setIndex(nextIdx);
    setFlipped(false);
  };

  const markCard = (status) => {
    setGrades((prev) => ({ ...prev, [index]: status }));
    if (index < total - 1) {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  };

  if (!total || !current) return null;

  const isInstrument = mode === "instruments";

  return (
    <section className="nu-fc-shell" aria-label={title}>
      <div className="nu-fc-head">
        <div>
          <span className="nu-badge nu-badge-highyield" style={{ marginBottom: 4 }}>
            <Sparkles size={12} /> {title}
          </span>
          <div className="nu-fc-progress-meta">
            Card <strong>{index + 1}</strong> of <strong>{total}</strong> &middot;{" "}
            <span style={{ color: "#15803d", fontWeight: 700 }}>{knownCount} Got It</span> &middot;{" "}
            <span style={{ color: "#b45309", fontWeight: 700 }}>{reviewCount} Review</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="nu-btn nu-btn-outline" style={{ height: 34, padding: "0 12px", fontSize: "0.8rem" }} onClick={restartNewDeck}>
            <Shuffle size={14} /> New 10 Cards
          </button>
          {onClose && (
            <button type="button" className="nu-btn nu-btn-outline" style={{ height: 34, padding: "0 12px", fontSize: "0.8rem" }} onClick={onClose}>
              <X size={14} /> Exit Drill
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="nu-fc-bar" aria-hidden="true">
        <div
          className="nu-fc-bar-fill"
          style={{ width: `${Math.round(((index + 1) / total) * 100)}%` }}
        />
      </div>

      {completedAll ? (
        <div className="nu-fc-summary">
          <CheckCircle2 size={36} color="#16a34a" style={{ margin: "0 auto 8px" }} />
          <h3 style={{ margin: "0 0 6px" }}>
            Drill Complete: {knownCount} / {total} Mastered ({Math.round((knownCount / total) * 100)}%)
          </h3>
          <p style={{ margin: "0 0 16px", color: "var(--nu-ink-muted)", fontSize: "0.9rem" }}>
            {reviewCount > 0
              ? `You marked ${reviewCount} card${reviewCount === 1 ? "" : "s"} for review. Shuffle a fresh 10-card set or revisit the full list.`
              : "Clean sweep! Try another randomized 10-card deck to stay sharp."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginBottom: 14 }}>
            <button type="button" className="nu-btn nu-btn-primary" onClick={restartNewDeck}>
              <Shuffle size={15} /> Practice Another 10 Cards
            </button>
            <button type="button" className="nu-btn nu-btn-outline" onClick={() => { setIndex(0); setFlipped(false); }}>
              <RotateCcw size={15} /> Review Current Deck
            </button>
          </div>
          <StudyShareBar
            compact
            path={sharePath}
            label="Challenge Classmates on WhatsApp"
            shareText={`I scored ${knownCount}/${total} on the Nursing Uganda ${isInstrument ? "OSCE Instrument" : "Medical Dictionary"} Flashcard Drill! Try 10 random cards:`}
          />
        </div>
      ) : (
        <>
          <div
            className={`nu-fc-card${flipped ? " is-flipped" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={flipped ? "Flashcard answer side, click to show prompt" : "Flashcard prompt side, click to reveal answer"}
            onClick={() => setFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
          >
            {!flipped ? (
              <div className="nu-fc-face nu-fc-face--front">
                <span className="nu-fc-kicker">
                  {isInstrument ? current.category : `${current.category} · ${current.bodySystem || "Clinical"}`}
                </span>

                {isInstrument ? (
                  <>
                    <div className="nu-fc-img-wrap">
                      <img
                        src={normalizeImg(current.image)}
                        alt="OSCE clinical instrument to identify"
                      />
                    </div>
                    <h3 className="nu-fc-prompt">Identify this instrument &amp; recall its clinical use + IPC rule</h3>
                  </>
                ) : (
                  <>
                    <h3 className="nu-fc-term">{current.term}</h3>
                    {current.pronunciation && (
                      <div className="nu-dict-pron">/{current.pronunciation}/</div>
                    )}
                    <p className="nu-fc-hint">Recall the clinical definition &amp; Nursing / UNMEB priority</p>
                  </>
                )}

                <span className="nu-fc-tap-cue">Click or press Space to reveal answer</span>
              </div>
            ) : (
              <div className="nu-fc-face nu-fc-face--back">
                <span className="nu-fc-kicker">Answer &amp; Clinical Key</span>
                {isInstrument ? (
                  <>
                    <h3 className="nu-fc-answer-title">{current.name}</h3>
                    <p className="nu-fc-answer-text"><strong>Clinical Use:</strong> {current.use}</p>
                    {current.sterilization && (
                      <p className="nu-fc-answer-meta"><strong>Sterilization / IPC:</strong> {current.sterilization}</p>
                    )}
                    {current.safety && (
                      <p className="nu-fc-answer-warn"><strong>Safety Watchpoint:</strong> {current.safety}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="nu-fc-answer-title">{current.term}</h3>
                    <p className="nu-fc-answer-text">{current.simpleDefinition || current.definition}</p>
                    {current.clinicalContext && (
                      <div className="nu-dict-priority" style={{ width: "100%", textAlign: "left" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: "#5b21b6", marginBottom: 2 }}>
                          <Stethoscope size={14} /> Nursing &amp; UNMEB Priority
                        </div>
                        <span>{current.clinicalContext}</span>
                      </div>
                    )}
                    {current.mnemonics && (
                      <p className="nu-fc-answer-meta"><strong>Mnemonic:</strong> {current.mnemonics}</p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="nu-fc-controls">
            <button
              type="button"
              className="nu-btn nu-btn-outline"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              style={{ height: 38, padding: "0 12px", fontSize: "0.84rem" }}
            >
              <ChevronLeft size={15} /> Prev
            </button>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {!flipped ? (
                <button
                  type="button"
                  className="nu-btn nu-btn-primary"
                  onClick={() => setFlipped(true)}
                  style={{ height: 38, padding: "0 18px", fontSize: "0.85rem" }}
                >
                  Reveal Answer
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="nu-btn nu-btn-outline"
                    onClick={() => markCard("review")}
                    style={{ height: 38, padding: "0 14px", fontSize: "0.84rem", borderColor: "#f59e0b", color: "#92400e", background: "#fffbeb" }}
                  >
                    Need Review
                  </button>
                  <button
                    type="button"
                    className="nu-btn nu-btn-primary"
                    onClick={() => markCard("known")}
                    style={{ height: 38, padding: "0 16px", fontSize: "0.84rem", background: "#15803d", borderColor: "#15803d" }}
                  >
                    <CheckCircle2 size={15} /> Got It!
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              className="nu-btn nu-btn-outline"
              disabled={index >= total - 1}
              onClick={() => goTo(index + 1)}
              style={{ height: 38, padding: "0 12px", fontSize: "0.84rem" }}
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
