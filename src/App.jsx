import React, { Component, Suspense, lazy, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import RouteSeo from "./components/RouteSeo";
import NursingLoader from "./components/NursingLoader";
import ContextOfferPopup from "./components/ContextOfferPopup";
import AuthDownloadModal from "./components/AuthDownloadModal";
import ChristmasBranding from "./components/ChristmasBranding";
import CookieConsentBanner from "./components/CookieConsentBanner";
import { COURSE_COUNT } from "./data/siteCounts";
import HomePage from "./pages/HomePage";
import { recoverFromChunkError } from "./utils/appRecovery";
import { COUNTRY_META, SLUG_TO_COUNTRY_KEY } from "./data/countryCurricula";
import { canonicalCountrySlug } from "./data/countryThemes";

/**
 * Lazy route loader that survives a dropped request and a mid-session deploy.
 *
 * Two failure modes, handled differently:
 *   transient network  retry the import a couple of times with a short backoff,
 *                      which costs nothing and avoids reloading the whole app
 *                      over one dropped request on a weak mobile connection
 *   stale build        the chunk hash no longer exists after a deploy, so retry
 *                      cannot help, purge the code caches and reload to pick
 *                      up the current bundle
 */
function lazyWithRetry(importer) {
  return lazy(async () => {
    const MAX_ATTEMPTS = 3;
    let lastErr;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        return await importer();
      } catch (err) {
        lastErr = err;
        if (attempt < MAX_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, attempt * 350));
        }
      }
    }

    // Still failing: treat it as a stale build and reload onto the new one.
    const reloading = await recoverFromChunkError();
    if (!reloading) throw lastErr;
    return new Promise(() => {}); // hold the render while the page reloads
  });
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <main className="nu-section">
          <div className="nu-container" style={{ maxWidth: 560, padding: "48px 16px", textAlign: "center" }}>
            <h1 style={{ marginBottom: 10 }}>Page update ready</h1>
            <p style={{ color: "var(--nu-ink-muted)", marginBottom: 20 }}>
              A newer version of this page was just published or your connection dropped briefly.
            </p>
            <button
              type="button"
              className="nu-btn nu-btn-primary"
              onClick={() => recoverFromChunkError(true)}
            >
              Reload Page Now
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

// Code-split secondary routes to minimize unused JS on initial landing load
const AdminPage = lazyWithRetry(() => import("./pages/AdminPage"));
const CartPage = lazyWithRetry(() => import("./pages/CartPage"));
const CheckoutPage = lazyWithRetry(() => import("./pages/CheckoutPage"));
const ClinicalToolsPage = lazyWithRetry(() => import("./pages/ClinicalToolsPage"));
const CountryStudyHubPage = lazyWithRetry(() => import("./pages/CountryStudyHubPage"));
const CountryTopicPage = lazyWithRetry(() => import("./pages/CountryTopicPage"));
const CourseDetailPage = lazyWithRetry(() => import("./pages/CourseDetailPage"));
const CoursePlayerPage = lazyWithRetry(() => import("./pages/CoursePlayerPage"));
const CoursesCatalogPage = lazyWithRetry(() => import("./pages/CoursesCatalogPage"));
const DictionaryPage = lazyWithRetry(() => import("./pages/DictionaryPage"));
const EbookReaderPage = lazyWithRetry(() => import("./pages/EbookReaderPage"));
const EbooksPage = lazyWithRetry(() => import("./pages/EbooksPage"));
const FreeQuizzesPage = lazyWithRetry(() => import("./pages/FreeQuizzesPage"));
const GlobalNursingPage = lazyWithRetry(() => import("./pages/GlobalNursingPage"));
const InstrumentsPage = lazyWithRetry(() => import("./pages/InstrumentsPage"));
const LoginPage = lazyWithRetry(() => import("./pages/LoginPage"));
const MedicalImagesPage = lazyWithRetry(() => import("./pages/MedicalImagesPage"));
const MockExamsPage = lazyWithRetry(() => import("./pages/MockExamsPage"));
const MyLearningPage = lazyWithRetry(() => import("./pages/MyLearningPage"));
const NclexRnAcademyPage = lazyWithRetry(() => import("./pages/NclexRnAcademyPage"));
const NclexRnExamsPage = lazyWithRetry(() => import("./pages/NclexRnExamsPage"));
const NclexRnPlayerPage = lazyWithRetry(() => import("./pages/NclexRnPlayerPage"));
const NurseTopicsPage = lazyWithRetry(() => import("./pages/NurseTopicsPage"));
const TrustPage = lazyWithRetry(() => import("./pages/TrustPage"));

/**
 * Suspense fallback for lazy routes, deliberately delayed.
 *
 * Opening a page used to show the loader twice in a row: once here while the
 * route chunk downloaded, then again inside the page while it fetched its data,
 * with the label swapping mid-load. The chunk is content-hashed and usually
 * cached, so it normally resolves well inside this delay, which means nothing
 * renders here and the page's own loader, with its specific label, is the only
 * one the reader sees. On a genuinely slow connection the fallback still
 * appears rather than leaving a blank screen.
 */
function PageLoader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <main className="nu-section">
      <div className="nu-container">
        <NursingLoader label="Preparing your clinical study notes..." />
      </div>
    </main>
  );
}

function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace(/^#/, "");
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    const scrollTopNow = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    scrollTopNow();
    if (new URLSearchParams(search).get("tab")) return;
    const t = setTimeout(scrollTopNow, 75);
    return () => clearTimeout(t);
  }, [pathname, hash]);

  return null;
}


/**
 * Country hubs moved from /global-nursing/<slug> to /nursing-<country>.
 * Resolves legacy and canonical slugs alike so old links, bookmarks and any
 * missed inbound link still land on the right hub rather than the 404 page.
 */
function LegacyCountryRedirect({ topics = false }) {
  const { countrySlug, topicSlug } = useParams();
  const key = SLUG_TO_COUNTRY_KEY[canonicalCountrySlug(countrySlug || "")];
  const meta = key ? COUNTRY_META[key] : null;
  if (!meta) return <Navigate to="/global-nursing" replace />;
  return <Navigate to={topics && topicSlug ? `${meta.topicsBase}/${topicSlug}` : meta.route} replace />;
}

export default function App() {
  const location = useLocation();
  const isPlayer = location.pathname.startsWith("/learn/");
  const isAuthPage = location.pathname === "/login";
  const hideNav = isPlayer || isAuthPage;
  const hideFooter = isAuthPage;

  useEffect(() => {
    if (location.pathname.startsWith("/nodadmin")) return;
    const path = location.pathname;
    const enteredAt = Date.now();
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {}

    const sendTrack = () => {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path,
          referrer: document.referrer || "",
          tz
        })
      }).catch(() => {});
    };
    const timer = setTimeout(sendTrack, 700);

    let sentDuration = false;
    const sendDuration = () => {
      if (sentDuration) return;
      const durationSec = Math.round((Date.now() - enteredAt) / 1000);
      if (durationSec < 2) return;
      sentDuration = true;
      const payload = JSON.stringify({ event: "duration", path, durationSec });
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      } else {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: payload
        }).catch(() => {});
      }
    };

    window.addEventListener("pagehide", sendDuration);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", sendDuration);
      sendDuration();
    };
  }, [location.pathname]);

  return (
    <>
      <ScrollToTop />
      <RouteSeo />
      <a className="nu-skip-link" href="#nu-main">
        Skip to main content
      </a>
      <ChristmasBranding />
      {!hideNav && <Navbar />}
      <ContextOfferPopup />
      <AuthDownloadModal />
      <AppErrorBoundary>
        <div id="nu-main" tabIndex={-1}>
        <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/courses" element={<CoursesCatalogPage />} />
          <Route path="/topics" element={<NurseTopicsPage />} />
          <Route path="/topics/:topicSlug" element={<CountryTopicPage />} />
          <Route path="/course/:slug" element={<CourseDetailPage />} />
          <Route path="/learn/:courseSlug" element={<CoursePlayerPage />} />
          <Route path="/learn/:courseSlug/:lessonSlug" element={<CoursePlayerPage />} />

          <Route path="/ebooks" element={<EbooksPage />} />
          <Route path="/ebooks/:slug" element={<EbookReaderPage />} />

          <Route path="/mock-exams" element={<MockExamsPage />} />
          <Route path="/mock-exams/:paperSlug" element={<MockExamsPage />} />
          <Route path="/quizzes" element={<FreeQuizzesPage />} />
          <Route path="/dictionary" element={<DictionaryPage />} />
          <Route path="/dictionary/:termSlug" element={<DictionaryPage />} />
          <Route path="/medical-images" element={<MedicalImagesPage />} />
          <Route path="/instruments" element={<InstrumentsPage />} />
          <Route path="/instruments/:instrumentSlug" element={<InstrumentsPage />} />
          <Route path="/clinical-tools" element={<ClinicalToolsPage />} />
          <Route path="/templates" element={<ClinicalToolsPage initialTabOverride="templates" />} />
          <Route path="/global-nursing" element={<GlobalNursingPage />} />
          {/* Legacy deep paths: every country hub now lives at /nursing-<country>.
              Apache issues the real 301s; this keeps in-app navigation correct. */}
          <Route path="/global-nursing/:countrySlug" element={<LegacyCountryRedirect />} />
          <Route path="/global-nursing/:countrySlug/topics/:topicSlug" element={<LegacyCountryRedirect topics />} />
          <Route path="/nursing-uganda" element={<CountryStudyHubPage forcedSlug="uganda-unmc-uhpab" />} />
          <Route path="/nursing-uganda/topics/:topicSlug" element={<CountryTopicPage countryKey="uganda" />} />
          <Route path="/nursing-kenya" element={<CountryStudyHubPage forcedSlug="kenya-nck" />} />
          <Route path="/nursing-kenya/topics/:topicSlug" element={<CountryTopicPage countryKey="kenya" />} />
          <Route path="/nursing-tanzania" element={<CountryStudyHubPage forcedSlug="tanzania-tnmc" />} />
          <Route path="/nursing-tanzania/topics/:topicSlug" element={<CountryTopicPage countryKey="tanzania" />} />
          <Route path="/nursing-gulf" element={<CountryStudyHubPage forcedSlug="gulf-dha-doh-scfhs" />} />
          <Route path="/nursing-gulf/topics/:topicSlug" element={<CountryTopicPage countryKey="gulf" />} />
          <Route path="/nursing-uk" element={<CountryStudyHubPage forcedSlug="united-kingdom-nmc" />} />
          <Route path="/nursing-uk/topics/:topicSlug" element={<CountryTopicPage countryKey="uk" />} />
          <Route path="/nursing-usa" element={<CountryStudyHubPage forcedSlug="united-states-nclex" />} />
          <Route path="/nursing-usa/topics/:topicSlug" element={<CountryTopicPage countryKey="usa" />} />
          <Route path="/nursing-canada" element={<CountryStudyHubPage forcedSlug="canada-nnas-nclex" />} />
          <Route path="/nursing-canada/topics/:topicSlug" element={<CountryTopicPage countryKey="canada" />} />
          <Route path="/nursing-australia" element={<CountryStudyHubPage forcedSlug="australia-ahpra-nmba" />} />
          <Route path="/nursing-australia/topics/:topicSlug" element={<CountryTopicPage countryKey="australia" />} />
          <Route path="/nclex-rn" element={<NclexRnAcademyPage />} />
          <Route path="/nclex-rn/learn" element={<NclexRnPlayerPage />} />
          <Route path="/nclex-rn/player" element={<Navigate to="/nclex-rn/learn" replace />} />
          <Route path="/nclex-rn/unit/:unitSlug" element={<NclexRnPlayerPage />} />
          <Route path="/nclex-rn/exams" element={<NclexRnExamsPage />} />

          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/my-learning" element={<MyLearningPage />} />
          <Route path="/nodadmin" element={<AdminPage />} />

          <Route path="/about" element={<TrustPage pageKey="about" />} />
          <Route path="/editorial-policy" element={<TrustPage pageKey="editorial-policy" />} />
          <Route path="/privacy-policy" element={<TrustPage pageKey="privacy-policy" />} />
          <Route path="/terms" element={<TrustPage pageKey="terms" />} />
          <Route path="/contact" element={<TrustPage pageKey="contact" />} />

          <Route
            path="*"
            element={
              <main className="nu-section">
                <div className="nu-container" style={{ maxWidth: 640, padding: "48px 16px" }}>
                  <h1>404 | Page Not Found</h1>
                  <p style={{ color: "var(--nu-ink-muted)", marginBottom: 20 }}>
                    The study unit or resource you requested does not exist or has moved.
                  </p>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <a href="/" className="nu-btn nu-btn-primary">Return Home</a>
                    <a href="/courses" className="nu-btn nu-btn-outline">Browse {COURSE_COUNT} Courses</a>
                  </div>
                </div>
              </main>
            }
          />
        </Routes>
        </Suspense>
        </div>
      </AppErrorBoundary>
      {!hideFooter && <Footer />}
      <CookieConsentBanner />
    </>
  );
}
