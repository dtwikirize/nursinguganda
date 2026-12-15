import React, { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import nuLogoDark from "../../assets/images/brand/nursing-uganda-logo-dark.svg";
import { COUNTRY_META } from "../data/countryCurricula";
import {
  ABBREVIATION_COUNT,
  COURSE_COUNT,
  DICTIONARY_TERM_COUNT,
  EBOOK_COUNT,
  INSTRUMENT_COUNT,
  PAST_PAPER_COUNT
} from "../data/siteCounts";
import { getActiveCountryContext } from "../utils/countryTheme";
import { openCookiePreferences } from "./CookieConsentBanner";
import CountryFlag from "./CountryFlag";

const GLOBAL_HUBS = [
  COUNTRY_META.uganda,
  COUNTRY_META.kenya,
  COUNTRY_META.tanzania,
  COUNTRY_META.gulf,
  COUNTRY_META.uk,
  COUNTRY_META.usa,
  COUNTRY_META.canada,
  COUNTRY_META.australia
].filter(Boolean);

export default function Footer() {
  const location = useLocation();
  const countryCtx = useMemo(() => getActiveCountryContext(location.pathname), [location.pathname]);
  const [subEmail, setSubEmail] = useState("");
  const [subMsg, setSubMsg] = useState("");
  const [subLoading, setSubLoading] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubLoading(true);
    setSubMsg("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: subEmail.trim(), source: "footer" })
      });
      const data = await res.json();
      if (!res.ok) {
        setSubMsg(data.error || "Please enter a valid email address.");
      } else {
        setSubMsg("Subscribed! Check your inbox for your weekly study digest confirmation.");
        setSubEmail("");
      }
    } catch {
      setSubMsg("Could not subscribe right now. Please try again later.");
    }
    setSubLoading(false);
  };

  return (
    <footer
      className="nu-footer nu-no-print"
      style={
        countryCtx
          ? {
              background: countryCtx.palette.footerBg,
              borderTop: `3px solid ${countryCtx.palette.footerBorder}`
            }
          : undefined
      }
    >
      <div className="nu-container">
        {/* Top Row: Brand Identity + Weekly Study Digest */}
        <div className="nu-footer-top">
          <div className="nu-footer-brand">
            <Link
              to={countryCtx ? countryCtx.meta.route : "/"}
              className="nu-footer-logo-link"
              aria-label="Nursing Uganda Home"
            >
              <img
                src={nuLogoDark}
                alt="Nursing Uganda"
                width="148"
                height="34"
                style={{ height: 34, width: "auto", display: "block" }}
              />
              {countryCtx && (
                <span className="nu-footer-country-pill">
                  <CountryFlag code={countryCtx.meta.flag} width={15} />
                  {countryCtx.meta.shortName}
                </span>
              )}
            </Link>
            <p className="nu-footer-mission">
              {countryCtx
                ? `${countryCtx.meta.academy} | ${countryCtx.meta.examBadge}. Localized clinical study notes, ${countryCtx.meta.unitLabel}, and full curriculum prep.`
                : "Independent nursing and midwifery study platform aligned with Uganda Clinical Guidelines 2023, WHO protocols, UNMEB, UHPAB, and international NCLEX-RN & NMC licensure pathways."}
            </p>
          </div>

          <div className="nu-footer-digest">
            <div className="nu-footer-digest-title">
              {countryCtx ? `Weekly ${countryCtx.meta.shortName} Exam & Clinical Digest` : "Weekly UNMEB & Clinical Revision Digest"}
            </div>
            <p className="nu-footer-digest-sub">
              Free high-yield revision notes, past-paper breakdowns, and clinical checklists every week.
            </p>
            <form onSubmit={handleSubscribe} className="nu-footer-digest-form">
              <input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="Enter student email..."
                aria-label="Weekly study digest email"
                className="nu-footer-digest-input"
              />
              <button
                type="submit"
                disabled={subLoading}
                className="nu-btn nu-btn-primary nu-footer-digest-btn"
                style={
                  countryCtx
                    ? {
                        background: countryCtx.palette.btnBg,
                        borderColor: "rgba(255,255,255,0.28)"
                      }
                    : undefined
                }
              >
                {subLoading ? "..." : "Subscribe"}
              </button>
            </form>
            {subMsg && (
              <small
                style={{
                  display: "block",
                  marginTop: 6,
                  color: countryCtx ? countryCtx.palette.footerAccent : "#C084FC"
                }}
              >
                {subMsg}
              </small>
            )}
          </div>
        </div>

        {/* Middle Row: 5-Column Mega Navigation */}
        <div className="nu-footer-grid nu-footer-mega-cols">
          {/* Column 1: Programmes & Units (Country-aware) */}
          {countryCtx ? (
            <div>
              <h4>{countryCtx.meta.shortName} Curriculum &amp; Courses</h4>
              <ul>
                <li><Link to={countryCtx.meta.route}>{countryCtx.meta.academy} Overview</Link></li>
                <li><Link to={`${countryCtx.meta.route}?tab=curriculum`}>Full {countryCtx.meta.shortName} Syllabus</Link></li>
                <li><Link to={`${countryCtx.meta.route}?tab=topics`}>{countryCtx.meta.shortName} Study Topics</Link></li>
                {(countryCtx.curriculum?.courses || []).map((c) => (
                  <li key={c.id}>
                    <Link to={`${countryCtx.meta.topicsBase}/${c.sampleTopicSlug}`}>{c.title}</Link>
                  </li>
                ))}
                <li><Link to={`${countryCtx.meta.route}?tab=offers`}>Premium {countryCtx.meta.shortName} Prep Pack</Link></li>
              </ul>
            </div>
          ) : (
            <div>
              <h4>Programmes &amp; Units</h4>
              <ul>
                <li><Link to="/courses">All {COURSE_COUNT} Study Courses</Link></li>
                <li><Link to="/topics">779 Nurse Study Topics</Link></li>
                <li><Link to="/courses?programme=certificate-in-nursing">Certificate in Nursing</Link></li>
                <li><Link to="/courses?programme=diploma-nursing-direct">Diploma in Nursing (Direct)</Link></li>
                <li><Link to="/courses?programme=diploma-nursing-extension">Diploma in Nursing (Extension)</Link></li>
                <li><Link to="/courses?programme=certificate-in-midwifery">Certificate in Midwifery</Link></li>
                <li><Link to="/courses?programme=diploma-in-midwifery-extension">Diploma in Midwifery (Extension)</Link></li>
                <li><Link to="/courses?programme=bachelor-of-nursing-science-top-up">BScN Top-Up Units</Link></li>
              </ul>
            </div>
          )}

          {/* Column 2: NCLEX-RN & Global Pathways */}
          <div>
            <h4>NCLEX-RN &amp; Global Pathways</h4>
            <ul>
              <li><Link to="/nclex-rn">NextGen NCLEX-RN Academy</Link></li>
              <li><Link to="/nclex-rn/learn">NCLEX-RN 16-Unit Course</Link></li>
              <li><Link to="/nclex-rn/exams">NCLEX-RN Practice Exams</Link></li>
              <li><Link to="/global-nursing">Global Nursing Hub (8)</Link></li>
              <li><Link to="/nursing-uganda">Uganda (UNMEB &amp; UNMC)</Link></li>
              <li><Link to="/nursing-uk">UK NMC (CBT &amp; OSCE)</Link></li>
              <li><Link to="/nursing-usa">USA (NextGen NCLEX-RN)</Link></li>
              <li><Link to="/nursing-canada">Canada (NNAS &amp; NCLEX)</Link></li>
              <li><Link to="/nursing-australia">Australia (AHPRA &amp; NMBA)</Link></li>
            </ul>
          </div>

          {/* Column 3: Exams, Quizzes & Library (Country-aware) */}
          {countryCtx ? (
            <div>
              <h4>{countryCtx.meta.shortName} Topics &amp; Reference</h4>
              <ul>
                <li><Link to={`${countryCtx.meta.route}?tab=practice`}>{countryCtx.meta.shortName} Quiz &amp; Lab Converter</Link></li>
                <li><Link to={`${countryCtx.meta.topicsBase}/dosage-calculations`}>Dosage &amp; IV Calculations</Link></li>
                <li><Link to={`${countryCtx.meta.topicsBase}/fluid-and-electrolyte-imbalance`}>Fluids &amp; Electrolytes</Link></li>
                <li><Link to={`${countryCtx.meta.topicsBase}/certificate-in-nursing-medical-nursing-ll-and-pharmacology-ll-diabetes-mellitus`}>Diabetes &amp; DKA Management</Link></li>
                <li><Link to={`${countryCtx.meta.topicsBase}/certificate-in-nursing-medical-nursing-i-and-pharmacology-i-hypertension`}>Cardiovascular &amp; Hypertension</Link></li>
                <li><Link to="/ebooks">{EBOOK_COUNT} Free Referenced eBooks (.pdf)</Link></li>
                <li><Link to="/dictionary">A–Z Medical Dictionary ({DICTIONARY_TERM_COUNT.toLocaleString()})</Link></li>
                <li><Link to="/instruments">Medical Instrument Atlas ({INSTRUMENT_COUNT})</Link></li>
              </ul>
            </div>
          ) : (
            <div>
              <h4>Exams &amp; Reference</h4>
              <ul>
                <li><Link to="/mock-exams">{PAST_PAPER_COUNT} UNMEB &amp; UHPAB Papers</Link></li>
                <li><Link to="/quizzes">Free Mixed Topic Quizzes (270 Qs)</Link></li>
                <li><Link to="/ebooks">{EBOOK_COUNT} Free Referenced eBooks (.pdf)</Link></li>
                <li><Link to="/dictionary">A–Z Medical Dictionary ({DICTIONARY_TERM_COUNT.toLocaleString()})</Link></li>
                <li><Link to="/dictionary?tab=abbreviations">{ABBREVIATION_COUNT} Ward Abbreviations</Link></li>
                <li><Link to="/medical-images">Medical Images Dictionary</Link></li>
                <li><Link to="/instruments">Medical Instrument Atlas ({INSTRUMENT_COUNT})</Link></li>
              </ul>
            </div>
          )}

          {/* Column 4: Clinical & Ward Tools */}
          <div>
            <h4>Clinical &amp; Ward Tools</h4>
            <ul>
              <li><Link to="/clinical-tools">IV Drip &amp; Dosage Calculators</Link></li>
              <li><Link to="/clinical-tools?tab=values">Normal Lab Ranges (SI ↔ US)</Link></li>
              <li><Link to="/clinical-tools?tab=checklists">10 Ward Emergency Checklists</Link></li>
              <li><Link to="/templates">8 Ward Chart Templates (.pdf)</Link></li>
              <li><Link to="/topics/dosage-calculations">Dosage &amp; IV Calculations Guide</Link></li>
              <li><Link to="/topics/fluid-and-electrolyte-imbalance">Fluids &amp; Electrolytes Guide</Link></li>
              <li><Link to="/topics/certificate-in-nursing-medical-nursing-i-and-pharmacology-i-hypertension">Hypertension &amp; Cardiac Care</Link></li>
              <li><Link to="/topics/certificate-in-nursing-medical-nursing-ll-and-pharmacology-ll-diabetes-mellitus">Diabetes &amp; DKA Management</Link></li>
            </ul>
          </div>

          {/* Column 5: Account, Trust & Support */}
          <div>
            <h4>Account &amp; Policies</h4>
            <ul>
              <li><Link to="/my-learning">My Learning &amp; Certificates</Link></li>
              <li><Link to="/login">Student Sign In / Register</Link></li>
              <li><Link to="/cart">Study Cart &amp; Checkout</Link></li>
              <li><Link to="/about">About Nursing Uganda</Link></li>
              <li><Link to="/editorial-policy">Editorial &amp; Clinical Review</Link></li>
              <li><Link to="/contact">Student Support &amp; Contact</Link></li>
              <li><Link to="/privacy-policy">Privacy &amp; Cookies Policy</Link></li>
              <li>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  style={{
                    background: "none",
                    border: 0,
                    padding: 0,
                    color: "inherit",
                    font: "inherit",
                    cursor: "pointer",
                    textDecoration: "underline",
                    opacity: 0.9
                  }}
                >
                  Cookie Preferences
                </button>
              </li>
              <li><Link to="/terms">Terms &amp; Medical Disclaimer</Link></li>
              <li>
                <a
                  href="mailto:support@nursinguganda.com"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#C084FC", fontWeight: 600 }}
                >
                  <Mail size={14} /> support@nursinguganda.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Global Country Hubs Strip + Payment Security */}
        <div className="nu-footer-hubs" aria-label="Global nursing study hubs and payment security">
          <div className="nu-footer-hubs-group">
            <span className="nu-footer-hubs-label">Study Hubs:</span>
            <div className="nu-footer-hubs-list">
              {GLOBAL_HUBS.map((hub) => {
                const isActive = countryCtx?.meta.key === hub.key;
                return (
                  <Link
                    key={hub.key}
                    to={hub.route}
                    className={`nu-footer-hub-chip${isActive ? " is-active" : ""}`}
                  >
                    <CountryFlag code={hub.flag} width={15} />
                    <span>{hub.shortName}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="nu-footer-payments" aria-label="Payments secured by Visa and PayPal">
            <span className="nu-footer-payments-label">
              <Lock size={13} aria-hidden="true" />
              <span>Payments secured by</span>
            </span>
            <span className="nu-footer-pay-badge" title="Visa">
              <svg width="44" height="14" viewBox="0 0 64 20" fill="none" role="img" aria-label="VISA">
                <path
                  d="M25.6 19.2H21.2L23.9 1.6H28.3L25.6 19.2ZM43.5 2C42.6 1.6 41.2 1.2 39.5 1.2C35.1 1.2 32 3.5 32 6.8C32 9.2 34.2 10.6 35.9 11.4C37.6 12.2 38.2 12.8 38.2 13.5C38.2 14.6 36.8 15.2 35.5 15.2C33.7 15.2 32.8 14.9 31.3 14.3L30.7 14L30.1 17.8C31.1 18.3 33 18.7 35 18.7C39.7 18.7 42.7 16.4 42.8 12.9C42.8 11 41.6 9.5 39.1 8.3C37.6 7.5 36.6 7 36.6 6.2C36.6 5.5 37.4 4.8 39.1 4.8C40.5 4.8 41.5 5.1 42.3 5.4L42.7 5.6L43.5 2ZM54.6 19.2H58.7L55.1 1.6H51.4C50.5 1.6 49.8 2.1 49.5 2.9L42.8 19.2H47.5L48.4 16.6H54.1L54.6 19.2ZM49.7 13L52 6.6L53.3 13H49.7ZM19.2 1.6L14.9 13.6L14.4 11.2C13.6 8.5 11.1 5.6 8.3 4.1L12.3 19.2H17L24 1.6H19.2Z"
                  fill="#1A1F71"
                />
                <path
                  d="M11 1.6H3.8L3.7 2C9.3 3.4 13 6.8 14.4 11.2L12.9 3.1C12.6 2.1 11.9 1.7 11 1.6Z"
                  fill="#F9A533"
                />
              </svg>
            </span>
            <span className="nu-footer-pay-badge" title="PayPal">
              <svg width="68" height="16" viewBox="0 0 90 22" fill="none" role="img" aria-label="PayPal">
                <path
                  d="M7.6 19.4H4.4C4 19.4 3.7 19 3.8 18.6L6.2 3.2C6.3 2.7 6.7 2.4 7.2 2.4H13.3C15.9 2.4 17.5 3.6 17.1 6.4C16.6 9.8 14.2 11.5 11.1 11.5H9.1L8.1 18.6C8.1 19.1 7.8 19.4 7.6 19.4Z"
                  fill="#003087"
                />
                <path
                  d="M19.2 6.8C18.6 10.6 15.9 12.6 12.2 12.6H10.4L9.3 19.8C9.2 20.1 9.5 20.4 9.8 20.4H12.3C12.7 20.4 13.1 20.1 13.1 19.7L13.8 15.2C13.9 14.8 14.2 14.5 14.6 14.5H15.8C18.8 14.5 21 13.1 21.5 9.9C21.8 8.2 21.1 7 19.2 6.8Z"
                  fill="#0079C1"
                />
                <text
                  x="25.5"
                  y="15.5"
                  fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
                  fontSize="12.5"
                  fontWeight="800"
                  letterSpacing="-0.3"
                >
                  <tspan fill="#003087">Pay</tspan>
                  <tspan fill="#0079C1">Pal</tspan>
                </text>
              </svg>
            </span>
          </div>
        </div>

        <div className="nu-footer-bottom">
          <span>
            © {new Date().getFullYear()} Nursing Uganda (nursinguganda.com). Independent educational revision resource | NOT affiliated with or an official credential from UNMEB, UHPAB, UNMC, or the Ministry of Health Uganda. Updated Dec 2026.{" "}
            <Link to="/terms" style={{ color: "#e2e8f0", textDecoration: "underline" }}>
              Read Medical &amp; Certificate Disclaimers
            </Link>
            .
          </span>
          <span>Uganda · support@nursinguganda.com</span>
        </div>
      </div>
    </footer>
  );
}
