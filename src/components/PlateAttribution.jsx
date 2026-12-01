import React from "react";
import { ExternalLink, Scale } from "lucide-react";

/**
 * Renders the credit line a freely-licensed plate must carry.
 *
 * CC BY (and CC BY-SA) permit commercial redistribution -- including inside
 * paid courses and downloadable notes -- but only while the author, the licence
 * and a link to the original are shown with the image, and any changes are
 * declared. That makes this component a licence obligation rather than styling:
 * wherever an imported plate is displayed, this goes with it.
 *
 * Plates authored in-house carry no `license` field and render nothing.
 */
export default function PlateAttribution({ plate, compact = false }) {
  if (!plate?.license) return null;

  const { author, license, licenseUrl, source, sourceUrl, collectionUrl, modified } = plate;

  return (
    <aside
      className="nu-plate-attribution"
      aria-label="Image credit and licence"
      style={{
        marginTop: compact ? 8 : 14,
        padding: compact ? "8px 10px" : "10px 12px",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: 8,
        fontSize: compact ? "0.72rem" : "0.76rem",
        color: "#475569",
        lineHeight: 1.55,
        textAlign: "left"
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 700, color: "#334155" }}>
        <Scale size={compact ? 11 : 13} aria-hidden="true" /> Image credit
      </span>{" "}
      {author && <span>{author}</span>}
      {source && (
        <>
          {" · "}
          {sourceUrl ? (
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer license">
              {source}
            </a>
          ) : (
            <span>{source}</span>
          )}
        </>
      )}
      {" · "}
      {licenseUrl ? (
        <a
          href={licenseUrl}
          target="_blank"
          rel="noopener noreferrer license"
          style={{ display: "inline-flex", alignItems: "center", gap: 3 }}
        >
          {license} <ExternalLink size={10} aria-hidden="true" />
        </a>
      ) : (
        <span>{license}</span>
      )}
      {collectionUrl && collectionUrl !== sourceUrl && (
        <>
          {" · "}
          <a href={collectionUrl} target="_blank" rel="noopener noreferrer">
            Collection
          </a>
        </>
      )}
      {modified && <div style={{ marginTop: 3, fontStyle: "italic" }}>{modified}</div>}
    </aside>
  );
}
