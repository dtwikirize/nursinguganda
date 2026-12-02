import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Lock,
  PlayCircle,
  ShoppingCart,
  ShieldCheck,
  Unlock
} from "lucide-react";
import { useApp } from "../context/AppContext";
import CountryFlag from "../components/CountryFlag";
import MedicalImageFrame from "../components/MedicalImageFrame";
import NclexNavStrip from "../components/NclexNavStrip";
import NursingLoader from "../components/NursingLoader";
import { setPageSeo } from "../components/RouteSeo";

const NCLEX_COURSE_ITEM = {
  slug: "nclex-rn-preparation-course",
  title: "NCLEX-RN Preparation Course (16-Week Complete Academy)",
  code: "NCLEX-RN 16W",
  programmeLabel: "USA & International NCLEX-RN Academy",
  priceUsd: 99,
  thumbnail: "/assets/images/udemy/cat-medsurg.webp",
  isFree: false
};

export default function NclexRnAcademyPage() {
  const { addToCart, cart, isEnrolled, user } = useApp();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [examsData, setExamsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openUnit, setOpenUnit] = useState(1);

  const enrolled = isEnrolled(NCLEX_COURSE_ITEM.slug) || Boolean(user?.isAdmin);
  const inCart = cart.some((c) => c.slug === NCLEX_COURSE_ITEM.slug);

  useEffect(() => {
    setPageSeo({
      title: "NCLEX-RN Preparation Course ($99 · 16-Week Academy) | Nursing Uganda",
      description:
        "Complete 16-Unit Next-Gen NCLEX-RN (NGN) Preparation Course aligned with Saunders 9th Ed., Kaplan & LaCharity PDA | 48 topics, 20-Q topic quizzes, 60-Q unit evaluations & 4 full NCLEX-RN Examinations.",
      canonicalPath: "/nclex-rn",
      type: "article"
    });
    Promise.all([
      fetch("/assets/data/nclex-rn-course.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/assets/data/nclex-rn-exams.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ])
      .then(([c, e]) => {
        setCourse(c);
        setExamsData(e);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleEnrollOrCart = () => {
    if (enrolled) {
      navigate("/nclex-rn/learn");
      return;
    }
    if (!inCart) {
      addToCart(NCLEX_COURSE_ITEM);
    }
    navigate("/cart");
  };

  if (loading) {
    return (
      <main className="nu-section">
        <div className="nu-container">
          <NursingLoader label="Loading 16-Week NCLEX-RN Preparation Academy..." />
        </div>
      </main>
    );
  }

  const units = course?.units || [];
  const exams = examsData?.exams || [];

  return (
    <main className="nu-nclex-theme" style={{ background: "#ffffff", minHeight: "85vh" }}>
      <NclexNavStrip />

      {/* Udemy-Style Dark Charcoal Hero + Crisp White Purchase Sidebar Card */}
      <section
        style={{
          backgroundImage:
            'linear-gradient(95deg, rgba(28, 29, 31, 0.96) 0%, rgba(28, 29, 31, 0.88) 56%, rgba(28, 29, 31, 0.72) 100%), url("/assets/images/countries/country-hero-usa.webp")',
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundColor: "#1c1d1f",
          color: "#ffffff",
          padding: "36px 0 42px",
          borderBottom: "1px solid #d1d7dc"
        }}
      >
        <div className="nu-container" style={{ maxWidth: 1180 }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.55fr) minmax(300px, 0.85fr)", gap: 32, alignItems: "center" }} className="nu-notes-two-col">
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.78rem", fontWeight: 700, color: "#c0c4fc", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 10 }}>
                <CountryFlag code="US" width={16} />
                <span>Next-Gen NCLEX-RN (NGN) · 16-Unit Complete Academy</span>
              </div>
              <h1 style={{ margin: "0 0 12px", fontSize: "clamp(1.65rem, 2.8vw, 2.25rem)", color: "#ffffff", lineHeight: 1.2 }}>
                NCLEX-RN Preparation Course
              </h1>
              <p style={{ margin: "0 0 20px", color: "#e2e8f0", fontSize: "1rem", lineHeight: 1.55, maxWidth: 680 }}>
                16 structured weekly units aligned with <strong>Saunders Comprehensive Review (9th Ed.)</strong>, <strong>Kaplan NCLEX-RN Prep</strong>, and <strong>LaCharity PDA</strong>, complete with 20-question topic quizzes, 60-question unit evaluations, and 4 full simulation exams.
              </p>

              {/* Clean 4-Column White Spec Strip */}
              <div
                style={{
                  background: "#ffffff",
                  color: "#1c1d1f",
                  borderRadius: 6,
                  border: "1px solid #d1d7dc",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
                  overflow: "hidden"
                }}
              >
                {[
                  { label: "Course Units", value: `${units.length} Weekly Units` },
                  { label: "Study Topics", value: `${course?.totalTopics || 48} Detailed Topics` },
                  { label: "Topic Quizzes", value: `${course?.totalTopicQuestions || 960} Qs (20/Topic)` },
                  { label: "Unit Evaluations", value: `${course?.totalEvaluationQuestions || 960} Qs (60/Unit)` }
                ].map((stat, idx, arr) => (
                  <div
                    key={stat.label}
                    style={{
                      padding: "12px 16px",
                      borderRight: idx < arr.length - 1 ? "1px solid #e8ecef" : "none"
                    }}
                  >
                    <div style={{ fontSize: "0.69rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#6a6f73" }}>
                      {stat.label}
                    </div>
                    <div style={{ marginTop: 2, fontSize: "0.88rem", fontWeight: 700, color: "#1c1d1f" }}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Udemy-Style Crisp White Enrollment Card */}
            <div
              style={{
                background: "#ffffff",
                color: "#1c1d1f",
                borderRadius: 6,
                border: "1px solid #d1d7dc",
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.22)",
                overflow: "hidden"
              }}
            >
              <div style={{ aspectRatio: "16 / 9", overflow: "hidden", borderBottom: "1px solid #e8ecef" }}>
                <img
                  src="/assets/images/countries/country-hero-usa.webp"
                  alt="Registered nurse in US clinical setting"
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%", display: "block" }}
                />
              </div>
              <div style={{ padding: 20 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
                  <strong style={{ fontSize: "1.9rem", color: "#1c1d1f", fontWeight: 800 }}>$99</strong>
                  <span style={{ textDecoration: "line-through", color: "#6a6f73", fontSize: "0.95rem" }}>$249</span>
                  <span className="nu-badge nu-badge-bestseller">60% OFF</span>
                </div>

                <button
                  type="button"
                  onClick={handleEnrollOrCart}
                  className="nu-btn nu-btn-primary"
                  style={{ width: "100%", marginBottom: 8 }}
                >
                  {enrolled ? (
                    <>
                      <Unlock size={16} /> Open 16-Week Course Player
                    </>
                  ) : (
                    <>
                      <ShoppingCart size={16} /> {inCart ? "Go to Cart ($99)" : "Enroll Now | $99"}
                    </>
                  )}
                </button>

                <Link
                  to="/nclex-rn/unit/unit-1-ngn-clinical-judgment-strategies"
                  className="nu-btn nu-btn-outline"
                  style={{ width: "100%", marginBottom: 14 }}
                >
                  <BookOpen size={15} /> Preview Course Unit 1 Free
                </Link>

                <ul style={{ margin: 0, padding: "12px 0 0", borderTop: "1px solid #e8ecef", listStyle: "none", display: "grid", gap: 7, fontSize: "0.83rem", color: "#2d2f31" }}>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={14} color="#15803d" /> 16 Course Units (48 Topics)</li>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={14} color="#15803d" /> 1,920+ Rationalized Practice Qs</li>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={14} color="#15803d" /> 4 Timed CAT Simulation Exams</li>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={14} color="#15803d" /> Full US Lab Exhibit &amp; Offline Notes</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Clean White Udemy Body */}
      <section className="nu-section" style={{ background: "#ffffff", paddingTop: 32 }}>
        <div className="nu-container" style={{ maxWidth: 1180 }}>
          {/* 1. Udemy "What this academy covers" Bordered Box (Zero loud dark/blue blocks) */}
          <div className="nu-learn-box" style={{ borderRadius: 6, marginBottom: 28 }}>
            <h2 style={{ fontSize: "1.35rem", margin: "0 0 14px", color: "#1c1d1f" }}>
              Why study with Nursing Uganda NCLEX-RN Academy
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
              {[
                {
                  eyebrow: "Best Value",
                  title: "$99 One-Time vs $160–$300+ Monthly Plans",
                  text: "Lifetime access to all 16 weekly units, 1,920+ rationalized questions, and 4 full CAT simulation exams with no recurring subscription fees."
                },
                {
                  eyebrow: "24-Week Study Plan",
                  title: "Saunders 9th + Kaplan + LaCharity PDA",
                  text: "Structured progression maps Foundations, Med-Surg, Paediatrics, Maternity, Psych & NGN Prioritization directly to core textbooks."
                },
                {
                  eyebrow: "International RN Track",
                  title: "CGFNS to State Board ATT & Visas",
                  text: "Step-by-step orientation covering CGFNS CES verification, compact State Board ATT, Pearson VUE booking, and EB-3 vs H-1B routes."
                }
              ].map((card) => (
                <div
                  key={card.title}
                  style={{
                    background: "#f7f9fa",
                    border: "1px solid #d1d7dc",
                    borderRadius: 6,
                    padding: "16px 18px"
                  }}
                >
                  <div style={{ fontSize: "0.71rem", fontWeight: 700, color: "var(--nu-purple-text)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>
                    {card.eyebrow}
                  </div>
                  <h3 style={{ margin: "0 0 6px", fontSize: "0.98rem", color: "#1c1d1f", lineHeight: 1.35 }}>
                    {card.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "#6a6f73", lineHeight: 1.5 }}>
                    {card.text}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 1B. Calm Light Video Orientation Card */}
          <div className="nu-udemy-box" style={{ background: "#f7f9fa", marginBottom: 32 }}>
            <div
              className="nu-notes-two-col"
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1.35fr) minmax(260px, 0.85fr)",
                gap: 24,
                alignItems: "center"
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  paddingBottom: "56.25%",
                  height: 0,
                  overflow: "hidden",
                  borderRadius: 6,
                  border: "1px solid #d1d7dc",
                  background: "#1c1d1f"
                }}
              >
                <iframe
                  src="https://www.youtube.com/embed/5EABM_CrXro?rel=0"
                  title="How to Become a Registered Nurse in the USA | Step-by-Step Guide for International Nurses"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    border: 0
                  }}
                />
              </div>

              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.74rem", fontWeight: 700, color: "var(--nu-purple-text)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
                  <PlayCircle size={14} /> Video Orientation
                </div>
                <h2 style={{ margin: "0 0 8px", fontSize: "1.28rem", color: "#1c1d1f", lineHeight: 1.3 }}>
                  How to Become a Registered Nurse in the USA
                </h2>
                <p style={{ margin: "0 0 12px", fontSize: "0.88rem", color: "#2d2f31", lineHeight: 1.55 }}>
                  Watch our step-by-step walkthrough for internationally educated nurses covering CGFNS verification, State Board ATT, NCLEX-RN booking, and sponsorship routes.
                </p>
                <ul style={{ margin: "0 0 14px", padding: 0, listStyle: "none", display: "grid", gap: 6, fontSize: "0.84rem", color: "#2d2f31" }}>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <CheckCircle2 size={15} color="#15803d" /> Nursing license &amp; transcript checks
                  </li>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <CheckCircle2 size={15} color="#15803d" /> State Board application &amp; Pearson VUE CAT
                  </li>
                  <li style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <CheckCircle2 size={15} color="#15803d" /> EB-3 permanent residency vs H-1B routes
                  </li>
                </ul>
                <a
                  href="https://www.youtube.com/watch?v=5EABM_CrXro"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nu-btn nu-btn-outline"
                  style={{ height: 38, fontSize: "0.83rem" }}
                >
                  Watch on @nursinguganda <ArrowRight size={14} />
                </a>
              </div>
            </div>
          </div>

          {/* 2. Reconstructed Visual Study Guides (3 Plates) */}
          <div style={{ marginBottom: 34 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: "0 0 4px", fontSize: "1.38rem", color: "#0f172a" }}>
                  Visual NCLEX-RN Roadmap &amp; Exam Blueprints
                </h2>
                <p style={{ margin: 0, color: "#475569", fontSize: "0.9rem" }}>
                  Step-by-step visual guides covering Foreign RN licensure &amp; visas, NGN Clinical Judgment item styles, and the 24-week ROI plan.
                </p>
              </div>
              <Link to="/nursing-usa" style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--nu-purple-text)", textDecoration: "none" }}>
                Open Full USA NCLEX &amp; Lab Converter Hub →
              </Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 16 }}>
              {[
                {
                  src: "/assets/images/medical-illustrations/nclex-foreign-rn-licensure-roadmap.webp",
                  alt: "International nurse 4-step US licensure workflow from CGFNS and Pearson VUE to EB-3 vs H-1B visa",
                  cap: "1. Foreign-Trained Nurse Licensure Flow & EB-3 vs H-1B Visas",
                  fullRow: true
                },
                {
                  src: "/assets/images/medical-illustrations/nclex-ngn-cat-question-formats.webp",
                  alt: "Next-Gen NCLEX 6-Step Clinical Judgment loop and high-yield SATA, Bowtie, Matrix, Case and Trend item formats",
                  cap: "2. NGN 6-Step CJMM Loop & 6 CAT Item Formats"
                },
                {
                  src: "/assets/images/medical-illustrations/nclex-24week-curriculum-value-map.webp",
                  alt: "24-week Saunders, Kaplan and LaCharity accelerated study roadmap with $99 complete access ROI breakdown",
                  cap: "3. 24-Week Intensive Schedule & $99 All-Inclusive Value"
                }
              ].map((fig) => (
                <figure
                  key={fig.src}
                  className="nu-udemy-card"
                  style={{
                    margin: 0,
                    gridColumn: fig.fullRow ? "1 / -1" : undefined
                  }}
                >
                  <MedicalImageFrame
                    src={fig.src}
                    alt={fig.alt}
                    title={fig.cap}
                    loading="lazy"
                    allowFocus={true}
                    imgStyle={{ width: "100%", height: "auto", display: "block", background: "#f8fafc" }}
                  />
                  <figcaption style={{ padding: "12px 16px", fontSize: "0.86rem", fontWeight: 700, color: "#1c1d1f", borderTop: "1px solid #e8ecef" }}>
                    {fig.cap}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          {/* 3. Calm White Udemy Tables: 24-Week Study Tracker + Foreign RN Fee & Visa Guide */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 20, marginBottom: 34 }}>
            <div className="nu-udemy-box">
              <h3 style={{ margin: "0 0 6px", fontSize: "1.12rem", color: "#1c1d1f", fontWeight: 700 }}>
                24-Week Master Study Tracker (Saunders + Kaplan + LaCharity)
              </h3>
              <p style={{ margin: "0 0 14px", fontSize: "0.85rem", color: "#6a6f73" }}>
                Six focused clinical blocks paired directly with interactive topic quizzes and unit evaluations below.
              </p>
              <div style={{ overflowX: "auto", borderRadius: 6, border: "1px solid #d1d7dc" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                  <thead>
                    <tr style={{ background: "#f7f9fa", color: "#1c1d1f", textAlign: "left" }}>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Weeks</th>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Core Clinical Domain</th>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Mapped Texts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Wks 1–3", "NGN Strategies, US Ethics, Delegation, Fluids & ABGs", "Saunders I–III · Kaplan 1–3 · LaCharity Ch.4"],
                      ["Wks 4–9", "Cardiac/EKG, Respiratory, Endocrine, Onco/Haem, Immune & GI", "Saunders VIII–XII · Case Studies 2, 5, 11, 12, 15"],
                      ["Wks 10–14", "Neuro/SCI, Renal/Dialysis, Eye/Ear, Skin & Musculoskeletal", "Saunders VII, XIII–XVI · LaCharity Ch.7, 9, 10, 11, 15, 17"],
                      ["Wks 15–18", "Maternity, Paediatrics, Psychiatric Nursing, Lifespan & ICU", "Saunders IV–VI, XVIII–XIX · LaCharity Ch.18, 19, 22"],
                      ["Wks 19–22", "Client Needs: Safe Care, Health Promo, Pharm/IV, Risk Reduction", "Kaplan Ch.4–10 · HIPAA · CDC Schedule · Septic Shock"],
                      ["Wks 23–24", "Daily Timed CAT Mock Simulations & Weak-Area Remediation", "4 Full CAT Mock Exams · Detailed Rationales"]
                    ].map(([wk, dom, ref], idx) => (
                      <tr key={wk} style={{ background: idx % 2 === 0 ? "#ffffff" : "#f7f9fa" }}>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", fontWeight: 700, color: "var(--nu-purple-text)", whiteSpace: "nowrap" }}>{wk}</td>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", fontWeight: 600, color: "#1c1d1f" }}>{dom}</td>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", color: "#6a6f73" }}>{ref}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="nu-udemy-box">
              <h3 style={{ margin: "0 0 6px", fontSize: "1.12rem", color: "#1c1d1f", fontWeight: 700 }}>
                Foreign-Trained RN Process, Statutory Fees &amp; US Visas
              </h3>
              <p style={{ margin: "0 0 14px", fontSize: "0.85rem", color: "#6a6f73" }}>
                Transparent breakdown of fees paid to US credentialing &amp; exam bodies alongside post-pass visa pathways.
              </p>
              <div style={{ overflowX: "auto", marginBottom: 14, borderRadius: 6, border: "1px solid #d1d7dc" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                  <thead>
                    <tr style={{ background: "#f7f9fa", color: "#1c1d1f", textAlign: "left" }}>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Stage &amp; Authority</th>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Typical Fee</th>
                      <th style={{ padding: "10px", borderBottom: "1px solid #d1d7dc" }}>Action Needed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["1. CGFNS CES Evaluation", "~$485", "O/A-Level records + school & Council verifications"],
                      ["2. State Board (e.g. TBON)", "~$75 + $40 prints", "Board application + IdentoGO fingerprints"],
                      ["3. Pearson VUE (ATT & Exam)", "~$200 + $150 intl", "Obtain ATT & schedule at global Pearson center"],
                      ["4. Nursing Uganda Academy", "$99 One-Time", "16 Units, 1,920+ Qs, 4 Mocks (vs $160–$300 elsewhere)"]
                    ].map(([st, fee, act], idx) => (
                      <tr key={st} style={{ background: idx % 2 === 0 ? "#ffffff" : "#f7f9fa" }}>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", fontWeight: 600, color: "#1c1d1f" }}>{st}</td>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", fontWeight: 700, color: "var(--nu-purple-text)", whiteSpace: "nowrap" }}>{fee}</td>
                        <td style={{ padding: "9px 10px", borderBottom: "1px solid #e8ecef", color: "#6a6f73" }}>{act}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ background: "#f7f9fa", border: "1px solid #d1d7dc", borderLeft: "3px solid #8710d8", borderRadius: 4, padding: "12px 14px", fontSize: "0.82rem", color: "#2d2f31", lineHeight: 1.55 }}>
                <strong>After Passing (Visas &amp; Placement):</strong> Compare direct hospital sponsorship vs staffing agency contracts.{" "}
                <strong>EB-3 Immigrant Visa</strong> grants permanent Green Card residency with spouse work authorization and children's schooling;{" "}
                <strong>H-1B Visa</strong> requires a BScN tied to one contract employer.
              </div>
            </div>
          </div>

          {/* 4. Udemy-Style 16 Course Units Curriculum Accordion */}
          <div style={{ marginBottom: 16 }}>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.4rem", color: "#1c1d1f" }}>
              Course content · 16 Weekly Units
            </h2>
            <p style={{ margin: 0, color: "#6a6f73", fontSize: "0.9rem" }}>
              Every unit includes detailed clinical study topics, Saunders &amp; Kaplan references, a 20-question topic quiz, and a 60-question mixed final evaluation.
            </p>
          </div>

          <div className="nu-accordion" style={{ marginBottom: 36 }}>
            {units.map((u) => {
              const isOpen = openUnit === u.unitNumber;
              const isFreePreview = u.unitNumber === 1 || enrolled;
              return (
                <div key={u.slug} className="nu-acc-group">
                  <button
                    type="button"
                    onClick={() => setOpenUnit(isOpen ? 0 : u.unitNumber)}
                    className="nu-acc-head"
                    style={{ cursor: "pointer" }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.72rem", fontWeight: 700, color: "#6a6f73", textTransform: "uppercase" }}>
                        <span>{u.weekLabel}</span>
                        <span>·</span>
                        <span>{u.topics.length} Topics · 60-Q Mixed Evaluation</span>
                        {u.unitNumber === 1 && (
                          <span className="nu-badge nu-badge-bestseller" style={{ fontSize: "0.66rem", padding: "2px 7px" }}>
                            FREE PREVIEW
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: "1rem", fontWeight: 700, color: "#1c1d1f", marginTop: 3 }}>
                        {u.title}
                      </div>
                    </div>
                    {isOpen ? <ChevronUp size={18} color="#1c1d1f" /> : <ChevronDown size={18} color="#1c1d1f" />}
                  </button>

                  {isOpen && (
                    <div style={{ padding: "14px 20px 18px", background: "#ffffff", borderTop: "1px solid #e8ecef" }}>
                      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
                        {u.topics.map((t, tIdx) => (
                          <div
                            key={t.slug}
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 10,
                              padding: "10px 14px",
                              borderRadius: 4,
                              background: "#f7f9fa",
                              border: "1px solid #e8ecef"
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              {isFreePreview ? <BookOpen size={15} color="var(--nu-purple-text)" /> : <Lock size={15} color="#6a6f73" />}
                              <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "#1c1d1f" }}>
                                {u.unitNumber}.{tIdx + 1} {t.title}
                              </span>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <span style={{ fontSize: "0.76rem", color: "#6a6f73", fontWeight: 600 }}>
                                {t.quiz?.length || 20} Qs
                              </span>
                              <Link
                                to={`/nclex-rn/unit/${u.slug}?topic=${t.slug}`}
                                style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--nu-purple-text)", textDecoration: "none" }}
                              >
                                {isFreePreview ? "Open Lesson →" : "Preview →"}
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, paddingTop: 12, borderTop: "1px solid #e8ecef" }}>
                        <div style={{ fontSize: "0.78rem", color: "#6a6f73" }}>
                          <strong>References:</strong> Saunders 9th Ed. · Kaplan NCLEX-RN · LaCharity PDA · NCSBN
                        </div>
                        <Link
                          to={`/nclex-rn/unit/${u.slug}?mode=eval`}
                          className="nu-btn nu-btn-dark"
                          style={{ height: 38, padding: "0 14px", fontSize: "0.82rem" }}
                        >
                          <ClipboardCheck size={14} /> Take {u.weekLabel} 60-Q Final Evaluation
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Single Calm Udemy Dark Charcoal Companion Course Band (matching HomePage series band) */}
          <div style={{ background: "#1c1d1f", color: "#ffffff", borderRadius: 12, padding: 28 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#c0c4fc", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                  Included Companion Course
                </div>
                <h2 style={{ margin: "4px 0 6px", fontSize: "1.4rem", color: "#ffffff" }}>
                  {examsData?.title || "NCLEX-RN Examinations (CAT & Next-Gen NGN Mock Suite)"}
                </h2>
                <p style={{ margin: 0, color: "#cbd5e1", fontSize: "0.9rem", maxWidth: 740 }}>
                  {examsData?.subtitle}
                </p>
              </div>
              <Link to="/nclex-rn/exams" className="nu-btn nu-btn-primary">
                Open NCLEX-RN Examinations <ArrowRight size={15} />
              </Link>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
              {exams.map((ex) => (
                <Link
                  key={ex.id}
                  to={`/nclex-rn/exams?exam=${ex.id}`}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #d1d7dc",
                    borderRadius: 6,
                    padding: 16,
                    textDecoration: "none",
                    color: "#1c1d1f"
                  }}
                >
                  <div style={{ fontSize: "0.74rem", color: "var(--nu-purple-text)", fontWeight: 700, marginBottom: 4 }}>
                    {ex.questions.length} Questions · {ex.durationMinutes} mins
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.94rem", lineHeight: 1.35, marginBottom: 6, color: "#1c1d1f" }}>
                    {ex.title}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "#6a6f73" }}>
                    Pass bar: {ex.passScore}% · Instant Rationales
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
