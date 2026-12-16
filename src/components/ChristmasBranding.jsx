import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, GraduationCap, Sparkles, X } from "lucide-react";

const BANNER_DISMISS_KEY = "nu_xmas_banner_dismissed_2026";
const SIDE_DISMISS_KEY = "nu_xmas_side_dismissed_2026";
const SNOW_PREF_KEY = "nu_xmas_snow_enabled_2026";
const BANNER_VARIANT_KEY = "nu_xmas_banner_variant_2026";

const BANNER_VARIANTS = [
  { id: "garland", num: "1", label: "Evergreen & Gold" },
  { id: "midnight", num: "2", label: "Midnight Frost" },
  { id: "candy", num: "3", label: "Velvet Candy Cane" },
  { id: "minimal", num: "4", label: "Clean Ivory & Holly" }
];

function resolveInitialVariant(search = "") {
  try {
    const q = new URLSearchParams(search).get("xmas");
    if (q) {
      const byNumOrId = BANNER_VARIANTS.find((v) => v.num === q || v.id === q.toLowerCase());
      if (byNumOrId) return byNumOrId.id;
    }
    const saved = localStorage.getItem(BANNER_VARIANT_KEY);
    if (BANNER_VARIANTS.some((v) => v.id === saved)) return saved;
  } catch {}
  return "midnight";
}

/**
 * Custom crisp vector Santa Hat perched on the top-left corner of the Navbar logo.
 */
export function SantaHatBadge() {
  return (
    <svg
      className="nu-xmas-santa-hat nu-no-print"
      viewBox="0 0 44 36"
      width="26"
      height="21"
      fill="none"
      aria-hidden="true"
    >
      {/* Drooping red cap */}
      <path
        d="M8 24C9 12 18 4 29 5C35 5.6 39 9.8 40 15.5C36.4 13.4 32.5 13.6 29.8 16.5C27.5 18.8 25.5 22 25 24H8Z"
        fill="#DC2626"
      />
      <path
        d="M11 23C12.8 14 19.5 7.8 28.5 7.6C22 10.2 17.5 15.8 16.2 23H11Z"
        fill="#EF4444"
      />
      {/* Fluffy white fur brim */}
      <rect x="5" y="22" width="23" height="7" rx="3.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      {/* Fluffy white pom-pom */}
      <circle cx="39" cy="17" r="4.3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
    </svg>
  );
}

/**
 * Custom vector Holly Leaves & Berries SVG for banners, hero pills, and festive cards.
 */
export function HollySprigIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {/* Left holly leaf */}
      <path
        d="M14 16C9.5 15.5 5.5 12.8 3.5 8.5C6.5 8.8 8.8 7.4 9.5 5.5C11.2 7.8 13.5 8.4 15.2 7.8C14.4 10.4 14.5 13.2 14 16Z"
        fill="#15803D"
        stroke="#DCFCE7"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      {/* Right holly leaf */}
      <path
        d="M14 16C18.5 15.5 22.5 12.8 24.5 8.5C21.5 8.8 19.2 7.4 18.5 5.5C16.8 7.8 14.5 8.4 12.8 7.8C13.6 10.4 13.5 13.2 14 16Z"
        fill="#16A34A"
        stroke="#DCFCE7"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      {/* Three bright crimson holly berries */}
      <circle cx="14" cy="15" r="3.1" fill="#DC2626" />
      <circle cx="11.3" cy="18.2" r="2.7" fill="#B91C1C" />
      <circle cx="16.7" cy="18.2" r="2.7" fill="#EF4444" />
      {/* Highlights */}
      <circle cx="13.1" cy="14.1" r="0.8" fill="#FECACA" />
      <circle cx="16.1" cy="17.4" r="0.7" fill="#FECACA" />
    </svg>
  );
}

/**
 * Custom vector Christmas Tree with Golden Star & Ornaments.
 */
export function ChristmasTreeIcon({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {/* Trunk */}
      <rect x="12" y="22" width="4" height="4" rx="0.8" fill="#92400E" />
      {/* Pine tiers */}
      <path d="M14 5L6.5 13.5H10.5L5.5 19H9.5L4.8 23H23.2L18.5 19H22.5L17.5 13.5H21.5L14 5Z" fill="#15803D" stroke="#86EFAC" strokeWidth="0.7" strokeLinejoin="round" />
      {/* Star topper */}
      <path d="M14 1.5L15.1 3.8L17.6 4.1L15.8 5.8L16.2 8.2L14 7L11.8 8.2L12.2 5.8L10.4 4.1L12.9 3.8L14 1.5Z" fill="#FBBF24" />
      {/* Ornaments */}
      <circle cx="12" cy="14" r="1.3" fill="#EF4444" />
      <circle cx="16.2" cy="16.8" r="1.3" fill="#FBBF24" />
      <circle cx="10.5" cy="20.2" r="1.3" fill="#38BDF8" />
      <circle cx="17.5" cy="20.5" r="1.2" fill="#F43F5E" />
    </svg>
  );
}

/**
 * Custom vector Wrapped Christmas Gift Box with Golden Ribbon Bow.
 */
function GiftBoxIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="3" y="9" width="18" height="12" rx="2" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.2" />
      <rect x="2" y="6" width="20" height="4" rx="1.2" fill="#EF4444" stroke="#FDE68A" strokeWidth="1.2" />
      <rect x="10.5" y="6" width="3" height="15" fill="#FBBF24" />
      <path d="M12 6C9.5 6 7.5 4.6 7.5 3.2C7.5 2 8.8 1.5 10.1 2.3C11.1 2.9 11.8 4.4 12 6Z" fill="#FBBF24" />
      <path d="M12 6C14.5 6 16.5 4.6 16.5 3.2C16.5 2 15.2 1.5 13.9 2.3C12.9 2.9 12.2 4.4 12 6Z" fill="#FBBF24" />
    </svg>
  );
}

/**
 * Custom vector Golden & Crimson Bauble Ornament for the Side Greeting Tab.
 */
function BaubleOrnamentIcon({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M14 1.5V4.5" stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="11.2" y="4.2" width="5.6" height="2.8" rx="1" fill="#FBBF24" />
      <circle cx="14" cy="16.2" r="9.5" fill="url(#nuBaubleGrad)" stroke="#FDE68A" strokeWidth="1.1" />
      <path
        d="M5.2 14.5C8.2 16.8 11 16.8 14 14.5C17 12.2 19.8 12.2 22.8 14.5"
        stroke="#FDE68A"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="10.5" cy="12" r="2" fill="rgba(255,255,255,0.34)" />
      <defs>
        <radialGradient id="nuBaubleGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(11 12) rotate(52) scale(14)">
          <stop stopColor="#EF4444" />
          <stop offset="0.65" stopColor="#B91C1C" />
          <stop offset="1" stopColor="#7F1D1D" />
        </radialGradient>
      </defs>
    </svg>
  );
}

// Deterministic lightweight snowflake layout (18 flakes) — pure CSS animated, zero JS timers.
const SNOWFLAKES = [
  { left: "4%", size: 11, dur: "13s", delay: "0s", drift: "18px", opacity: 0.75 },
  { left: "10%", size: 8, dur: "16s", delay: "2.5s", drift: "-14px", opacity: 0.55 },
  { left: "17%", size: 13, dur: "14s", delay: "5s", drift: "22px", opacity: 0.7 },
  { left: "24%", size: 9, dur: "18s", delay: "1.2s", drift: "-18px", opacity: 0.5 },
  { left: "31%", size: 12, dur: "15s", delay: "6.8s", drift: "16px", opacity: 0.68 },
  { left: "38%", size: 7, dur: "17s", delay: "3.4s", drift: "-12px", opacity: 0.48 },
  { left: "45%", size: 11, dur: "13.5s", delay: "8.1s", drift: "20px", opacity: 0.65 },
  { left: "52%", size: 9, dur: "16.5s", delay: "0.7s", drift: "-16px", opacity: 0.55 },
  { left: "59%", size: 14, dur: "14.5s", delay: "4.3s", drift: "24px", opacity: 0.72 },
  { left: "66%", size: 8, dur: "19s", delay: "7.2s", drift: "-15px", opacity: 0.5 },
  { left: "73%", size: 11, dur: "15.2s", delay: "2.1s", drift: "15px", opacity: 0.66 },
  { left: "80%", size: 9, dur: "17.4s", delay: "5.9s", drift: "-20px", opacity: 0.54 },
  { left: "87%", size: 12, dur: "13.8s", delay: "1.8s", drift: "18px", opacity: 0.7 },
  { left: "94%", size: 8, dur: "16.2s", delay: "4.9s", drift: "-14px", opacity: 0.52 }
];

const BULB_COLORS = ["red", "gold", "green", "ice", "red", "gold", "green", "ice", "red", "gold", "green", "ice", "red", "gold", "green", "ice"];

function isFocusedStudyRoute(pathname = "") {
  return (
    pathname.startsWith("/learn/") ||
    pathname.startsWith("/nclex-rn/learn") ||
    pathname.startsWith("/nclex-rn/unit/") ||
    pathname.startsWith("/nclex-rn/exams") ||
    pathname.startsWith("/ebooks/") ||
    pathname === "/login" ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/nodadmin")
  );
}

/**
 * Top Festive Christmas Banner (4 Switchable Designs) + Snow Toggle.
 */
export function ChristmasTopBanner({ snowEnabled, onToggleSnow }) {
  const location = useLocation();
  const [variant, setVariant] = useState(() => resolveInitialVariant(location.search));
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(BANNER_DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("xmas");
    if (!q) return;
    const match = BANNER_VARIANTS.find((v) => v.num === q || v.id === q.toLowerCase());
    if (match) {
      setVariant(match.id);
      try {
        localStorage.setItem(BANNER_VARIANT_KEY, match.id);
      } catch {}
    }
  }, [location.search]);

  if (dismissed) return null;

  const selectVariant = (id) => {
    setVariant(id);
    try {
      localStorage.setItem(BANNER_VARIANT_KEY, id);
    } catch {}
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(BANNER_DISMISS_KEY, "1");
    } catch {}
  };

  return (
    <div
      className={`nu-xmas-banner nu-xmas-banner--${variant} nu-no-print`}
      role="region"
      aria-label="Christmas seasonal greeting"
    >
      {/* Top accent bar: twinkling lights for garland/midnight, candy-cane stripe for candy, holly trim for minimal */}
      {(variant === "garland" || variant === "midnight") && (
        <div className="nu-xmas-lights" aria-hidden="true">
          {BULB_COLORS.map((color, idx) => (
            <span key={idx} className={`nu-xmas-bulb nu-xmas-bulb--${color}`} />
          ))}
        </div>
      )}
      {variant === "candy" && <div className="nu-xmas-candy-trim" aria-hidden="true" />}

      <div className="nu-xmas-banner-inner">
        <div className="nu-xmas-banner-main">
          <span className="nu-xmas-pill">
            {variant === "minimal" || variant === "candy" ? (
              <HollySprigIcon size={16} />
            ) : (
              <ChristmasTreeIcon size={16} />
            )}
            <span>{variant === "midnight" ? "HOLIDAY EDITION" : "MERRY CHRISTMAS"}</span>
          </span>

          <p className="nu-xmas-text">
            <strong>Season&apos;s Greetings, Nurses &amp; Midwives!</strong>{" "}
            <span>87 free eBooks &amp; 270+ quizzes open all holiday.</span>
          </p>
        </div>

        <div className="nu-xmas-banner-actions">
          <Link to="/ebooks" className="nu-xmas-cta">
            <GiftBoxIcon size={14} />
            <span>87 Free eBooks</span>
          </Link>
          <Link to="/courses" className="nu-xmas-cta nu-xmas-cta--gold">
            <span>Courses</span>
          </Link>
          <button
            type="button"
            className={`nu-xmas-snow-btn${snowEnabled ? " is-on" : ""}`}
            onClick={onToggleSnow}
            aria-pressed={snowEnabled}
            title={snowEnabled ? "Pause festive snowfall" : "Turn on festive snowfall"}
          >
            <span aria-hidden="true">❄</span>
            <span className="nu-xmas-snow-label">{snowEnabled ? "Snow" : "Off"}</span>
          </button>

          <div className="nu-xmas-variant-switch" role="group" aria-label="Switch Christmas banner style">
            {BANNER_VARIANTS.map((v) => (
              <button
                key={v.id}
                type="button"
                title={`Banner Style ${v.num}: ${v.label}`}
                aria-pressed={variant === v.id}
                onClick={() => selectVariant(v.id)}
                className={`nu-xmas-var-dot${variant === v.id ? " is-active" : ""}`}
              >
                {v.num}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="nu-xmas-close"
        aria-label="Dismiss Christmas banner"
        onClick={handleDismiss}
      >
        <X size={15} />
      </button>
    </div>
  );
}

/**
 * Left-Side Festive Ornament Badge & Expandable Holiday Card (desktop-friendly, non-intrusive)
 * + Optional Gentle Snowfall Overlay.
 */
export default function ChristmasBranding() {
  const location = useLocation();
  const pathname = location.pathname || "/";
  const hideTopBanner = pathname.startsWith("/learn/") || pathname === "/login" || pathname.startsWith("/nodadmin");
  const focusedStudy = isFocusedStudyRoute(pathname);

  const [snowEnabled, setSnowEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(SNOW_PREF_KEY);
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });

  const [sideDismissed, setSideDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(SIDE_DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  // Starts minimized as the compact bauble pill so initial page load never
  // covers main editorial content (strict Better Ads & Google AdSense review compliance).
  const [sideOpen, setSideOpen] = useState(false);

  useEffect(() => {
    setSideOpen(false);
  }, [pathname]);

  const toggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SNOW_PREF_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  };

  const dismissSide = (e) => {
    if (e) e.stopPropagation();
    setSideOpen(false);
    setSideDismissed(true);
    try {
      sessionStorage.setItem(SIDE_DISMISS_KEY, "1");
    } catch {}
  };

  return (
    <>
      {!hideTopBanner && (
        <ChristmasTopBanner snowEnabled={snowEnabled} onToggleSnow={toggleSnow} />
      )}

      {/* Gentle CSS snowfall on browse pages when enabled */}
      {snowEnabled && !focusedStudy && (
        <div className="nu-xmas-snowfall nu-no-print" aria-hidden="true">
          {SNOWFLAKES.map((flake, i) => (
            <span
              key={i}
              className="nu-xmas-flake"
              style={{
                left: flake.left,
                fontSize: `${flake.size}px`,
                animationDuration: flake.dur,
                animationDelay: flake.delay,
                "--nu-flake-drift": flake.drift,
                opacity: flake.opacity
              }}
            >
              ❄
            </span>
          ))}
        </div>
      )}

      {/* Docked Left-Side Festive Ornament Greeting Badge & Card */}
      {!focusedStudy && !sideDismissed && (
        <div className="nu-xmas-side-wrap nu-no-print">
          {sideOpen ? (
            <aside className="nu-xmas-side-card" role="dialog" aria-label="Nursing Uganda Christmas Greeting">
              <div className="nu-xmas-side-card-head">
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <HollySprigIcon size={22} />
                  <span className="nu-xmas-side-kicker">FESTIVE EDITION · 2026</span>
                </div>
                <button
                  type="button"
                  className="nu-xmas-side-icon-close"
                  onClick={() => setSideOpen(false)}
                  aria-label="Minimize Christmas card"
                >
                  <X size={15} />
                </button>
              </div>

              <h3 className="nu-xmas-side-title">
                Merry Christmas &amp; Happy New Year!
              </h3>
              <p className="nu-xmas-side-body">
                Thank you to every nursing student, midwife, and clinical educator serving patients across wards this festive season. Keep learning &amp; shining!
              </p>

              <div className="nu-xmas-side-links">
                <Link to="/ebooks" className="nu-xmas-side-link" onClick={() => setSideOpen(false)}>
                  <BookOpen size={15} />
                  <span>Read 87 Free Study eBooks</span>
                </Link>
                <Link to="/quizzes" className="nu-xmas-side-link" onClick={() => setSideOpen(false)}>
                  <Sparkles size={15} />
                  <span>Holiday Topic Quizzes (270 Qs)</span>
                </Link>
                <Link to="/courses" className="nu-xmas-side-link" onClick={() => setSideOpen(false)}>
                  <GraduationCap size={15} />
                  <span>Explore All 85 Nursing Courses</span>
                </Link>
              </div>

              <div className="nu-xmas-side-foot">
                <button
                  type="button"
                  className="nu-xmas-side-snow-toggle"
                  onClick={toggleSnow}
                >
                  ❄ {snowEnabled ? "Pause Snowfall" : "Enable Snowfall"}
                </button>
                <button
                  type="button"
                  className="nu-xmas-side-hide-btn"
                  onClick={dismissSide}
                >
                  Hide badge
                </button>
              </div>
            </aside>
          ) : (
            <div className="nu-xmas-side-tab-group">
              <button
                type="button"
                className="nu-xmas-side-tab"
                onClick={() => setSideOpen(true)}
                aria-label="Open Christmas greeting card"
              >
                <BaubleOrnamentIcon size={22} />
                <span className="nu-xmas-side-tab-copy">
                  <strong>Merry Christmas!</strong>
                  <small>Holiday Study Wishes</small>
                </span>
              </button>
              <button
                type="button"
                className="nu-xmas-side-tab-dismiss"
                onClick={dismissSide}
                aria-label="Dismiss Christmas side badge"
                title="Hide holiday badge"
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
