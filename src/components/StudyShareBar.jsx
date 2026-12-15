import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

const SITE_ORIGIN = "https://nursinguganda.com";

function WhatsAppIcon({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.77 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.14-.97-.32-1.67-.62-2.94-1.27-4.86-4.23-5.01-4.43-.15-.2-1.2-1.59-1.2-3.04 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1 2.08 1.31 2.38 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.57.35.07.12.07.72-.17 1.4z" />
    </svg>
  );
}

/**
 * Reusable 1-Click WhatsApp Class-Group & Study Link Share Bar.
 *
 * Props:
 *  - path: canonical path (e.g. "/quizzes?topic=pharmacology" or "/ebooks/book-...")
 *  - shareText: pre-filled WhatsApp message text before the URL
 *  - label: primary button label (defaults to "Share to WhatsApp Group")
 *  - heading: optional callout prompt text shown beside buttons in non-compact mode
 *  - compact: boolean — renders inline pill buttons without a card wrapper
 *  - variant: "light" | "dark"
 */
export default function StudyShareBar({
  path = "",
  shareText = "Free Nursing & Midwifery Study Resource on Nursing Uganda:",
  label = "Share on WhatsApp",
  heading = "Studying with classmates? Share to your WhatsApp class group:",
  compact = false,
  variant = "light"
}) {
  const [copied, setCopied] = useState(false);

  const fullUrl = path
    ? path.startsWith("http")
      ? path
      : `${SITE_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`
    : typeof window !== "undefined"
      ? `${SITE_ORIGIN}${window.location.pathname}${window.location.search}`
      : SITE_ORIGIN;

  const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${fullUrl}`)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for older browsers
      try {
        const el = document.createElement("textarea");
        el.value = fullUrl;
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {}
    }
  };

  const buttons = (
    <div className="nu-share-actions">
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="nu-share-wa-btn"
      >
        <WhatsAppIcon size={16} />
        <span>{label}</span>
      </a>
      <button
        type="button"
        onClick={handleCopy}
        className={`nu-share-copy-btn${variant === "dark" ? " nu-share-copy-btn--dark" : ""}`}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        <span>{copied ? "Link Copied!" : "Copy Link"}</span>
      </button>
    </div>
  );

  if (compact) {
    return <div className="nu-share-inline nu-no-print">{buttons}</div>;
  }

  return (
    <div className={`nu-share-card${variant === "dark" ? " nu-share-card--dark" : ""} nu-no-print`}>
      <div className="nu-share-copy">{heading}</div>
      {buttons}
    </div>
  );
}
