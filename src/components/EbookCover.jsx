import React from "react";
import { getEbookTheme } from "../utils/ebookThemes";

/**
 * Editorial multi-color medical textbook cover for Nursing Uganda custom site
 * books (10 Pinterest-inspired layouts & color systems). Non-site InfoBooks
 * covers remain untouched in their own branches above.
 */
export default function EbookCover({ ebook, presetId = "", compact = false }) {
  if (!ebook) return null;
  const theme = getEbookTheme(ebook, presetId);
  const coverThumb = ebook.coverImage
    ? ebook.coverImage.startsWith("/")
      ? ebook.coverImage
      : `/${ebook.coverImage}`
    : "/assets/images/udemy/cat-anatomy.webp";

  if (ebook.importedFromInfoBooks && ebook.useEditorialCover) {
    return (
      <div
        className={`nu-textbook-cover ${compact ? "is-compact" : ""}`}
        style={{
          background: `linear-gradient(155deg, ${theme.primaryHex} 0%, ${theme.primaryHex} 62%, #0f172a 100%)`
        }}
      >
        <span
          className="nu-textbook-spine"
          style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.22), rgba(0,0,0,0.34), transparent)" }}
          aria-hidden="true"
        />
        <div className="nu-textbook-topbar" style={{ background: theme.accentHex }}>
          <span>{ebook.category}</span>
          <span>{ebook.updatedAt || "2026"}</span>
        </div>
        <div className="nu-textbook-body" style={{ justifyContent: "space-between" }}>
          <div>
            <div className="nu-textbook-kicker" style={{ color: "#e2e8f0" }}>
              FREE CLINICAL REFERENCE
            </div>
            <h3 className="nu-textbook-title" style={{ fontSize: compact ? "1.02rem" : "1.14rem", WebkitLineClamp: 4 }}>
              {ebook.title}
            </h3>
          </div>
          {!compact && ebook.clinicalReviewer && (
            <p className="nu-textbook-sub" style={{ marginTop: "auto" }}>
              {ebook.clinicalReviewer}
            </p>
          )}
        </div>
        <div className="nu-textbook-foot">
          <span>{(ebook.chapters || []).length || ebook.chapterCount || 5} Sections · ~{ebook.estimatedPages || 90} pp.</span>
          <span className="nu-textbook-badge" style={{ background: theme.accentHex }}>
            FREE BOOK
          </span>
        </div>
      </div>
    );
  }

  if (ebook.importedFromInfoBooks && ebook.coverImage?.includes("/book-covers/")) {
    return (
      <div
        className={`nu-textbook-cover ${compact ? "is-compact" : ""}`}
        style={{ background: "#0f172a", padding: 0, overflow: "hidden", position: "relative" }}
      >
        <img
          src={coverThumb}
          alt={ebook.title}
          width="360"
          height="480"
          loading="lazy"
          decoding="async"
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center", display: "block" }}
        />
        <span
          className="nu-textbook-badge"
          style={{
            position: "absolute",
            bottom: 10,
            right: 10,
            background: "#09090B",
            color: "#ffffff",
            boxShadow: "0 2px 8px rgba(0,0,0,0.45)"
          }}
        >
          FREE · {ebook.estimatedPages || 90} pp.
        </span>
      </div>
    );
  }

  const layout = theme.layout || "wave";
  const chaptersCount = ebook.chapters?.length || ebook.chapterCount || 6;
  const pagesCount = ebook.estimatedPages || 90;

  // Custom Site Books: 10 distinct Pinterest-inspired medical cover styles
  const bgStyle = (() => {
    if (layout === "split") return { background: theme.primaryHex, color: theme.inkHex };
    if (layout === "mesh") {
      return {
        backgroundColor: theme.primaryHex,
        backgroundImage: "radial-gradient(rgba(14,58,117,0.12) 1px, transparent 1px)",
        backgroundSize: "12px 12px",
        color: theme.inkHex
      };
    }
    if (layout === "wave") return { background: "#FFFFFF", color: theme.inkHex };
    if (layout === "dark") return { background: theme.primaryHex, color: theme.inkHex };
    if (layout === "frame") return { background: "#FFFFFF", color: theme.inkHex };
    if (layout === "curved") {
      return {
        background: `linear-gradient(145deg, ${theme.primaryHex} 0%, ${theme.primaryHex} 54%, ${theme.accentHex} 54.5%, ${theme.accentHex} 100%)`,
        color: theme.inkHex
      };
    }
    if (layout === "frosted") {
      return {
        background: `linear-gradient(180deg, ${theme.primaryHex} 0%, #F4FAFD 60%, #FFFFFF 100%)`,
        color: theme.inkHex
      };
    }
    if (layout === "petrol") {
      return {
        background: `linear-gradient(160deg, ${theme.primaryHex} 0%, #072228 100%)`,
        color: theme.inkHex
      };
    }
    if (layout === "swiss") return { background: theme.primaryHex, color: theme.inkHex };
    if (layout === "pastel") {
      return {
        background: `linear-gradient(155deg, ${theme.primaryHex} 0%, #46AAB2 100%)`,
        color: theme.inkHex
      };
    }
    return { background: theme.primaryHex, color: theme.inkHex };
  })();

  const topbarBg =
    layout === "split"
      ? theme.accentHex
      : layout === "wave"
        ? theme.accentHex
        : layout === "swiss"
          ? theme.secondaryHex
          : layout === "dark"
            ? "#262B30"
            : layout === "frosted"
              ? theme.secondaryHex
              : theme.accentHex;

  const badgeBg =
    layout === "dark"
      ? theme.secondaryHex
      : layout === "pastel"
        ? theme.secondaryHex
        : theme.accentHex;

  return (
    <div
      className={`nu-textbook-cover nu-cover--${layout} ${theme.isLight ? "is-light-cover" : ""} ${compact ? "is-compact" : ""}`}
      style={bgStyle}
    >
      {/* Book Spine Highlight */}
      <span
        className="nu-textbook-spine"
        style={{
          background:
            layout === "split"
              ? theme.accentHex
              : layout === "curved"
                ? theme.secondaryHex
                : theme.isLight
                  ? "linear-gradient(90deg, rgba(15,23,42,0.14), rgba(15,23,42,0.04), transparent)"
                  : "linear-gradient(90deg, rgba(255,255,255,0.22), rgba(0,0,0,0.34), transparent)"
        }}
        aria-hidden="true"
      />

      {/* Layout-specific decorative SVG / color-block layers */}
      {layout === "split" && (
        <span className="nu-cover-deco-split" style={{ background: theme.accentHex }} aria-hidden="true" />
      )}
      {layout === "pastel" && (
        <span className="nu-cover-deco-triangle" style={{ borderTopColor: theme.accentHex }} aria-hidden="true" />
      )}
      {layout === "wave" && (
        <svg className="nu-cover-deco-wave" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,36 C95,8 210,74 360,26 L360,120 L0,120 Z" fill={theme.secondaryHex} opacity="0.24" />
          <path d="M0,56 C120,24 235,88 360,44 L360,120 L0,120 Z" fill={theme.accentHex} />
        </svg>
      )}

      {/* Top Ribbon */}
      <div className="nu-textbook-topbar" style={{ background: topbarBg }}>
        <span>Nursing Uganda Press &middot; {theme.vol}</span>
        <span>2026 UCG / WHO</span>
      </div>

      {/* Cover Main Body */}
      <div className="nu-textbook-body">
        <div
          className="nu-textbook-kicker"
          style={{
            color:
              layout === "mesh" || layout === "swiss"
                ? theme.accentHex
                : theme.isLight
                  ? theme.mutedInkHex
                  : "#e2e8f0"
          }}
        >
          {theme.series}
        </div>

        <h3
          className="nu-textbook-title"
          style={{
            color: theme.inkHex,
            borderLeft: layout === "dark" ? `3px solid ${theme.accentHex}` : undefined,
            paddingLeft: layout === "dark" ? 8 : undefined
          }}
        >
          {ebook.title}
        </h3>

        {!compact && ebook.subtitle && (
          <p className="nu-textbook-sub" style={{ color: theme.mutedInkHex }}>
            {ebook.subtitle}
          </p>
        )}

        {/* ECG / Clinical Divider for Mesh & Swiss layouts */}
        {(layout === "mesh" || layout === "swiss") && (
          <svg className="nu-cover-ecg-line" viewBox="0 0 220 20" aria-hidden="true">
            <polyline
              fill="none"
              stroke={theme.accentHex}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points="0,11 65,11 76,11 82,4 89,17 96,2 103,14 109,11 220,11"
            />
          </svg>
        )}

        {/* Specimen Window Frame */}
        <div
          className="nu-textbook-window"
          style={{
            borderColor:
              layout === "frame"
                ? theme.secondaryHex
                : layout === "frosted"
                  ? theme.accentHex
                  : layout === "dark"
                    ? theme.accentHex
                    : theme.accentHex
          }}
        >
          <img
            src={coverThumb}
            alt={ebook.title}
            width="480"
            height="270"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>

      {/* Cover Publisher Footer */}
      <div
        className="nu-textbook-foot"
        style={{
          color: layout === "wave" ? "#FFFFFF" : theme.isLight ? theme.mutedInkHex : "rgba(226, 232, 240, 0.92)"
        }}
      >
        <span>{chaptersCount} Chapters &middot; ~{pagesCount} pp.</span>
        <span className="nu-textbook-badge" style={{ background: badgeBg, color: "#FFFFFF" }}>
          FREE PDF
        </span>
      </div>
    </div>
  );
}
