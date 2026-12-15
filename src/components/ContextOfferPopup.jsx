import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Globe2,
  GraduationCap,
  Layers,
  ShoppingCart,
  Sparkles,
  X
} from "lucide-react";
import { formatUgxApprox, formatUsd, useApp } from "../context/AppContext";
import { getActiveCountryContext } from "../utils/countryTheme";
import { UNMEB_PASS_ITEM, getAllAccessCartItem, getProgrammeBundleItem } from "../utils/offers";
import { ChristmasTreeIcon, HollySprigIcon } from "./ChristmasBranding";

const DISMISS_KEY = "nu_popup_dismissed_at";
const DISMISS_WINDOW_MS = 24 * 60 * 60 * 1000;

/** One dismissal silences auto-opening everywhere for 24 hours. */
function dismissedToday() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < DISMISS_WINDOW_MS;
  } catch {
    return false;
  }
}

export default function ContextOfferPopup() {
  const location = useLocation();
  const navigate = useNavigate();
  const { catalog, cart, cartTotalUsd, enrollments, isEnrolled, addToCart, user } = useApp();

  const path = location.pathname || "/";
  const isHiddenRoute =
    path === "/login" ||
    path.startsWith("/checkout") ||
    path.startsWith("/nodadmin");

  const countryCtx = useMemo(() => getActiveCountryContext(path), [path]);

  const hasAllAccess =
    Boolean(user?.isAdmin) ||
    enrollments.includes("all-access-pass") ||
    cart.some((x) => x.slug === "all-access-pass");

  const hasExamPass =
    hasAllAccess ||
    enrollments.includes("unmeb-mock-pass") ||
    enrollments.length >= 1;

  const zone = useMemo(() => {
    if (path.startsWith("/cart")) return "cart";
    if (path.startsWith("/learn/")) return "learn";
    if (path.startsWith("/course/")) return "course";
    if (path.startsWith("/nclex-rn")) return "nclex";
    if (countryCtx) return "country";
    if (path.startsWith("/global-nursing")) return "global";
    if (path.startsWith("/ebooks")) return "books";
    if (path.startsWith("/mock-exams") || path.startsWith("/quizzes")) return "exams";
    if (
      path.startsWith("/topics") ||
      path.startsWith("/dictionary") ||
      path.startsWith("/clinical-tools") ||
      path.startsWith("/templates")
    ) {
      return "topics";
    }
    return "home";
  }, [path, countryCtx]);

  const activeCourse = useMemo(() => {
    const courses = catalog?.courses || [];
    if (path.startsWith("/learn/") || path.startsWith("/course/")) {
      const slug = path.split("/")[2] || "";
      return courses.find((c) => c.slug === slug) || null;
    }
    return null;
  }, [path, catalog]);

  const activeProgBundle = useMemo(() => {
    if (!activeCourse?.programmeId) return null;
    const prog = (catalog?.programmes || []).find((p) => p.id === activeCourse.programmeId);
    return getProgrammeBundleItem(prog, catalog?.courses || []);
  }, [activeCourse, catalog]);

  const unitEnrolled = activeCourse ? isEnrolled(activeCourse.slug, activeCourse.isFree) : false;

  // Smart, non-repetitive spotlight modes tailored to the current route & user state.
  const availableModes = useMemo(() => {
    if (zone === "cart") {
      return !hasAllAccess && cart.length > 0 ? ["offer"] : [];
    }

    if (zone === "learn" || zone === "course") {
      if (hasAllAccess || unitEnrolled || activeCourse?.isFree) return [];
      return ["offer", "books"];
    }

    if (zone === "country" && countryCtx) {
      const isNclexCountry = countryCtx.key === "usa" || countryCtx.key === "canada";
      if (hasAllAccess) return ["books"];
      return isNclexCountry ? ["country", "nclex", "offer"] : ["country", "offer", "books"];
    }

    if (zone === "global") {
      return hasAllAccess ? ["books"] : ["global", "offer", "nclex"];
    }

    if (zone === "exams") {
      if (hasExamPass) return [];
      return ["offer", "books"];
    }

    if (zone === "books") {
      return hasAllAccess ? ["xmas"] : ["offer", "nclex", "xmas"];
    }

    if (zone === "topics") {
      return hasAllAccess ? ["xmas", "books"] : ["books", "offer", "xmas"];
    }

    if (zone === "nclex") {
      // Already on NCLEX-RN — don't pitch NCLEX-RN back to them.
      return hasAllAccess ? ["xmas", "books"] : ["books", "offer", "xmas"];
    }

    // Home page: prioritize Festive All-Access, Holiday Wishes & Free Books, with NCLEX-RN as an option.
    if (hasAllAccess) return ["xmas", "books", "nclex"];
    return ["offer", "xmas", "books", "nclex"];
  }, [zone, countryCtx, hasAllAccess, hasExamPass, unitEnrolled, activeCourse, cart.length]);

  // Whether the popup is allowed to auto-open on engagement (vs. manual FAB click only).
  const shouldAutoOpen = useMemo(() => {
    if (isHiddenRoute || availableModes.length === 0) return false;
    if (zone === "cart" || zone === "nclex") return false;
    if (hasAllAccess) return false;
    if ((zone === "learn" || zone === "course") && (unitEnrolled || activeCourse?.isFree)) return false;
    if (zone === "exams" && hasExamPass) return false;
    return true;
  }, [isHiddenRoute, availableModes.length, zone, hasAllAccess, unitEnrolled, activeCourse, hasExamPass]);

  const [modeIdx, setModeIdx] = useState(0);
  const activeMode = availableModes[modeIdx % Math.max(availableModes.length, 1)] || "offer";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setModeIdx(0);
    setOpen(false);
    if (!shouldAutoOpen) return;
    if (dismissedToday()) return;

    // Conditional engagement trigger: only show after meaningful scroll (>=55%
    // on scrollable pages) OR exit-intent after at least 10 seconds on the page.
    let fired = false;
    const mountedAt = Date.now();
    const show = () => {
      if (fired) return;
      fired = true;
      setOpen(true);
    };
    const onScroll = () => {
      const total = document.documentElement.scrollHeight;
      if (total <= window.innerHeight * 1.35) return;
      const seen = window.scrollY + window.innerHeight;
      if (seen >= total * 0.55) show();
    };
    const onExitIntent = (e) => {
      if (e.clientY <= 0 && Date.now() - mountedAt >= 10000) show();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("mouseout", onExitIntent);

    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("mouseout", onExitIntent);
    };
  }, [shouldAutoOpen, path]);

  const handleClose = () => {
    setOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  if (isHiddenRoute || availableModes.length === 0) return null;

  const allAccessItem = getAllAccessCartItem(catalog?.courses || []);

  const buyNow = (item) => {
    if (!item) return;
    addToCart(item);
    setOpen(false);
    navigate("/checkout");
  };

  let badgeIcon = <Layers size={14} />;
  let fabText = "Full platform access";
  let kicker = "FULL PLATFORM ALL-ACCESS";
  let headline = "Units from $2.49, or unlock everything";
  let body = "Paid units start at $2.49 each. The Full Platform All-Access Pass covers all 85 courses and 109+ mock papers in one purchase.";
  let priceMeta = `${formatUsd(allAccessItem.priceUsd)} ($${allAccessItem.separatelyUsd.toFixed(2)} if bought separately) · ${formatUgxApprox(allAccessItem.priceUsd)}`;
  let primaryLabel = `Full All-Access · ${formatUsd(allAccessItem.priceUsd)}`;
  let primaryAction = () => buyNow(allAccessItem);
  let secondaryLabel = "Browse All Courses";
  let secondaryAction = () => { setOpen(false); navigate("/courses"); };

  if (activeMode === "country" && countryCtx) {
    const offer = countryCtx.curriculum?.premiumOffer;
    const isOnHubPage = path === countryCtx.meta.route || path === `/global-nursing/${countryCtx.meta.slug}`;
    badgeIcon = <Globe2 size={14} />;
    fabText = `${countryCtx.meta.shortName} · ${countryCtx.meta.examBadge}`;
    kicker = offer?.badge || `${countryCtx.meta.shortName.toUpperCase()} LICENSURE TRACK`;
    headline = offer?.title || `${countryCtx.meta.academy} Complete Study Pack`;
    body = offer?.features?.slice(0, 2).join(" · ") || `Localized ${countryCtx.meta.shortName} clinical topics, ${countryCtx.meta.unitLabel}, and ${countryCtx.meta.examBadge} practice.`;
    priceMeta = `${offer?.price || "$14.99"} · ${countryCtx.meta.examBadge}`;
    primaryLabel = isOnHubPage ? `View ${countryCtx.meta.shortName} Prep Pack` : `Open ${countryCtx.meta.shortName} Prep Pack`;
    primaryAction = () => {
      setOpen(false);
      navigate(`${countryCtx.meta.route}?tab=offers`);
    };
    secondaryLabel = `${countryCtx.meta.shortName} Past Exams`;
    secondaryAction = () => {
      setOpen(false);
      navigate(`${countryCtx.meta.route}?tab=practice`);
    };
  } else if (activeMode === "global") {
    badgeIcon = <Globe2 size={14} />;
    fabText = "8 Country Hubs";
    kicker = "GLOBAL NURSING LICENSURE";
    headline = "Localized Study Hubs for 8 Countries";
    body = "Prepare for UK NMC, Kenya NCK, Tanzania TNMC, Uganda UNMC, Gulf Prometric, USA, Canada, and Australia with local lab units and drug names.";
    priceMeta = "Free study notes + country-specific exam prep packs";
    primaryLabel = "Explore All-Access Pass";
    primaryAction = () => buyNow(allAccessItem);
    secondaryLabel = "Browse Country Hubs";
    secondaryAction = () => { setOpen(false); navigate("/global-nursing"); };
  } else if (activeMode === "nclex") {
    badgeIcon = <Sparkles size={14} />;
    fabText = "NCLEX-RN Academy";
    kicker = "INTERNATIONAL LICENSING TRACK";
    headline = "NCLEX-RN Complete 16-Unit Academy ($99)";
    body = "Prepare for US, Canadian & Australian licensure with NGN 6-step Clinical Judgment lessons, High-Yield Pharmacology, and 4 adaptive CAT exams.";
    priceMeta = "$99.00 · complete 16-unit academy";
    primaryLabel = "Open NCLEX-RN Academy";
    primaryAction = () => { setOpen(false); navigate("/nclex-rn"); };
    secondaryLabel = "Try CAT Mock Exams";
    secondaryAction = () => { setOpen(false); navigate("/nclex-rn/exams"); };
  } else if (activeMode === "xmas") {
    badgeIcon = <ChristmasTreeIcon size={15} />;
    fabText = "Holiday Study Pack";
    kicker = "MERRY CHRISTMAS & HAPPY HOLIDAYS";
    headline = "Festive Revision Wishes from Nursing Uganda";
    body = "Enjoy open holiday access to 87 referenced nursing eBooks, 270+ free clinical quiz questions, and structured exam prep across 8 countries.";
    priceMeta = "Free Holiday Study Resources · Open 24/7";
    primaryLabel = "Explore 87 Free eBooks";
    primaryAction = () => { setOpen(false); navigate("/ebooks"); };
    secondaryLabel = "Try Free Topic Quizzes";
    secondaryAction = () => { setOpen(false); navigate("/quizzes"); };
  } else if (activeMode === "books") {
    badgeIcon = <BookOpen size={14} />;
    fabText = "87 Free Books";
    kicker = "FREE TEXTBOOKS & CLINICAL GUIDES";
    headline = "Read Full-Book Pharmacology & Clinical Guides";
    body = "Explore 87 free nursing & medical books featuring organized whole-book chapters, sticky side Table of Contents, and instant PDF exports.";
    priceMeta = "100% Free Open Study Access · All 87 Books";
    primaryLabel = "Open Instant Clinical Pharmacology";
    primaryAction = () => { setOpen(false); navigate("/ebooks/book-instant-clinical-pharmacology"); };
    secondaryLabel = "Browse 87 Free Books";
    secondaryAction = () => { setOpen(false); navigate("/ebooks"); };
  } else if (activeMode === "offer") {
    if (zone === "learn" && activeCourse) {
      kicker = "STUDY PREVIEW";
      headline = `Unlock Full ${activeCourse.title}`;
      body = `Get all ${activeCourse.lessonCount} clinical topics, quizzes & the certificate for this unit, or unlock every course sitewide.`;
      priceMeta = `${formatUsd(activeCourse.priceUsd)} (${formatUgxApprox(activeCourse.priceUsd)})`;
      primaryLabel = `Unlock Unit · ${formatUsd(activeCourse.priceUsd)}`;
      primaryAction = () => buyNow(activeCourse);
      secondaryLabel = `All-Access (85 Units) · ${formatUsd(allAccessItem.priceUsd)}`;
      secondaryAction = () => buyNow(allAccessItem);
    } else if (zone === "course" && activeCourse) {
      kicker = "SINGLE UNIT OR FULL ACCESS";
      headline = "Choose a single unit or everything";
      body = `Enroll in ${activeCourse.title} for ${formatUsd(activeCourse.priceUsd)}, or unlock ALL 85 courses + 109 past papers.`;
      primaryLabel = `Full All-Access · ${formatUsd(allAccessItem.priceUsd)}`;
      primaryAction = () => buyNow(allAccessItem);
      secondaryLabel = activeProgBundle
        ? `${activeCourse.programmeLabel} Bundle · ${formatUsd(activeProgBundle.priceUsd)}`
        : `Single Unit · ${formatUsd(activeCourse.priceUsd)}`;
      secondaryAction = () => buyNow(activeProgBundle || activeCourse);
    } else if (zone === "exams") {
      kicker = "UNMEB EXAM PREP";
      headline = "Unlock All 109+ Past Papers & Full Courses";
      body = "Practice timed UNMEB & UHPAB mock exams with complete marking guides, or unlock every study course & exam bank together.";
      priceMeta = `${formatUsd(UNMEB_PASS_ITEM.priceUsd)} (${formatUgxApprox(UNMEB_PASS_ITEM.priceUsd)})`;
      primaryLabel = `Unlock Past Papers · ${formatUsd(UNMEB_PASS_ITEM.priceUsd)}`;
      primaryAction = () => buyNow(UNMEB_PASS_ITEM);
      secondaryLabel = `All 85 Courses + Papers · ${formatUsd(allAccessItem.priceUsd)}`;
      secondaryAction = () => buyNow(allAccessItem);
    } else if (zone === "cart") {
      kicker = "COMPLETE ACCESS UPGRADE";
      headline = `Switch to All-Access for ${formatUsd(allAccessItem.priceUsd)}`;
      body = `Your cart totals ${formatUsd(cartTotalUsd)}. Upgrade to unlock all 85 nursing courses plus 109+ UNMEB mock papers.`;
      primaryLabel = `Upgrade to All-Access · ${formatUsd(allAccessItem.priceUsd)}`;
      primaryAction = () => buyNow(allAccessItem);
      secondaryLabel = "Continue With Cart";
      secondaryAction = handleClose;
    }
  }

  const getModeLabel = (m) => {
    if (m === "xmas") return "Holiday Wishes";
    if (m === "country" && countryCtx) return `${countryCtx.meta.shortName} Prep`;
    if (m === "global") return "Global Hubs";
    if (m === "nclex") return "NCLEX-RN ($99)";
    if (m === "books") return "87 Free Books";
    return "All-Access Pass";
  };

  if (!open) {
    return (
      <button
        type="button"
        className="nu-offer-fab nu-offer-fab--xmas nu-no-print"
        onClick={() => setOpen(true)}
        aria-label={`Open ${fabText} spotlight`}
      >
        <ChristmasTreeIcon size={16} /> {fabText}
      </button>
    );
  }

  return (
    <aside className="nu-offer-popup nu-offer-popup--xmas nu-no-print" role="dialog" aria-label="Featured Nursing Spotlight">
      <div className="nu-offer-xmas-strip">
        <HollySprigIcon size={16} />
        <span>FESTIVE HOLIDAY EDITION · 2026</span>
      </div>
      <button type="button" className="nu-offer-close" onClick={handleClose} aria-label="Close spotlight popup">
        <X size={16} />
      </button>

      {availableModes.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10, paddingRight: 22 }}>
          {availableModes.map((m, idx) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeIdx(idx)}
              style={{
                border: "1px solid",
                borderColor: activeMode === m ? "var(--nu-purple)" : "#e2e8f0",
                background: activeMode === m ? "#f5f3ff" : "#ffffff",
                color: activeMode === m ? "var(--nu-purple)" : "#475569",
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                cursor: "pointer"
              }}
            >
              {getModeLabel(m)}
            </button>
          ))}
        </div>
      )}

      <div className="nu-offer-kicker">{kicker}</div>
      <h3 className="nu-offer-title">{headline}</h3>
      <p className="nu-offer-body">{body}</p>
      <div className="nu-offer-price-meta">
        {activeMode === "nclex" ? <GraduationCap size={14} color="#7c3aed" /> : <CheckCircle2 size={14} color="#7c3aed" />}
        <span><strong>{priceMeta}</strong></span>
      </div>
      <div className="nu-offer-actions">
        <button type="button" className="nu-btn nu-btn-primary nu-offer-cta-main" onClick={primaryAction}>
          {activeMode === "offer" && <ShoppingCart size={15} />} {primaryLabel}
        </button>
        <button type="button" className="nu-btn nu-btn-outline nu-offer-cta-alt" onClick={secondaryAction}>
          {secondaryLabel} <ArrowRight size={14} />
        </button>
      </div>
    </aside>
  );
}
