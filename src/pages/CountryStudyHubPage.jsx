import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import AdSlot from "../components/AdSlot";
import CountryFlag from "../components/CountryFlag";
import CountryPastExamsPanel from "../components/CountryPastExamsPanel";
import NursingLoader from "../components/NursingLoader";
import { setPageSeo } from "../components/RouteSeo";
import { LessonSections } from "../components/TopicVisuals";
import { formatUgxApprox, formatUsd, useApp } from "../context/AppContext";
import { getAllAccessCartItem } from "../utils/offers";
import {
  getCountryHubOfflineUrls,
  isOfflinePackSaved,
  saveOfflinePack,
  removeOfflinePack
} from "../utils/offlineLibrary";
import {
  COUNTRY_CURRICULA,
  COUNTRY_META,
  DRUG_NAME_EQUIVALENTS,
  LAB_CONVERSIONS,
  SLUG_TO_COUNTRY_KEY
} from "../data/countryCurricula";
import { canonicalCountrySlug, COUNTRY_HERO_IMAGES, getCountryTheme } from "../data/countryThemes";

// Course card cover thumbnails using distinct studio 3D & specialty clinical illustrations.
function pickCountryCourseCover(title = "") {
  const t = String(title || "").toLowerCase();
  if (/pharm|drug|calc|dose|prescrib|iv/.test(t)) return "/assets/images/udemy/cover-pharmacology-vials.webp";
  if (/midwif|obstet|matern|antenat|labour|gynae/.test(t)) return "/assets/images/udemy/cover-obstetric-pelvis.webp";
  if (/paed|pediat|child|neonat|imci|unepi/.test(t)) return "/assets/images/udemy/cover-paediatrics-neonatal.webp";
  if (/emerg|triage|acute|icu|sepsis|critical|cardio|ecg/.test(t)) return "/assets/images/udemy/cover-emergency-triage.webp";
  if (/communit|public|wash|malaria|hiv|infect/.test(t)) return "/assets/images/udemy/cover-public-health-vaccines.webp";
  if (/ethic|leader|law|code|osce|assess|handover|communicat|jci/.test(t)) return "/assets/images/udemy/course-vitals-equipment-3d.webp";
  return "/assets/images/udemy/cover-surgical-tray.webp";
}

// Derived from COUNTRY_META so a route change can never leave a dead button here.
const COUNTRY_SWITCHER_LINKS = Object.values(COUNTRY_META).map((m) => ({
  label: m.shortName,
  code: m.flag,
  to: m.route
}));

const COUNTRY_TOPIC_BLUEPRINTS = {
  uk: {
    focusLabel: "UK NMC CBT & OSCE Priority",
    categories: ["Medical-Surgical Nursing", "Foundations of Nursing", "Mental Health & Psychology", "Leadership, Research & Ethics"],
    keywords: ["vital", "sepsis", "stroke", "pneumonia", "diabetes", "insulin", "palliative", "safeguarding", "ethics", "documentation", "catheter", "hand", "infection", "cardiac", "heart failure", "anticoagulant", "oxygen", "hypertension", "pain"]
  },
  usa: {
    focusLabel: "US NGN NCLEX-RN Priority",
    categories: ["Medical-Surgical Nursing", "Pharmacology", "Midwifery & Maternal Health", "Paediatrics & Child Health"],
    keywords: ["shock", "renal", "electrolyte", "cardiovascular", "heart", "respiratory", "asthma", "pneumonia", "labour", "pregnancy", "eclampsia", "pediatric", "insulin", "antibiotic", "emergency", "acid", "fluid", "neurolog"]
  },
  canada: {
    focusLabel: "Canada NNAS & REx-PN Priority",
    categories: ["Community & Public Health", "Mental Health & Psychology", "Leadership, Research & Ethics", "Foundations of Nursing"],
    keywords: ["mental", "depression", "suicide", "anxiety", "communication", "counseling", "ethics", "legal", "community", "primary", "immunization", "palliative", "chronic", "family", "substance", "therapeutic", "management"]
  },
  australia: {
    focusLabel: "Australia Ahpra / NSQHS Priority",
    categories: ["Leadership, Research & Ethics", "Medical-Surgical Nursing", "Foundations of Nursing", "Anatomy & Physiology"],
    keywords: ["safety", "quality", "infection", "wound", "burn", "fracture", "assessment", "shock", "first aid", "emergency", "hand hygiene", "transfusion", "medication", "pain", "respiratory", "cardiovascular"]
  },
  kenya: {
    focusLabel: "Kenya NCK Licensure Priority",
    categories: ["Midwifery & Maternal Health", "Paediatrics & Child Health", "Community & Public Health", "Pharmacology"],
    keywords: ["malaria", "hiv", "tuberculosis", "imci", "immunization", "antenatal", "postpartum", "labour", "eclampsia", "diarrhoea", "newborn", "sick child", "typhoid", "cholera", "contraception"]
  },
  tanzania: {
    focusLabel: "Tanzania TNMC Licensure Priority",
    categories: ["Community & Public Health", "Midwifery & Maternal Health", "Paediatrics & Child Health", "Medical-Surgical Nursing"],
    keywords: ["partograph", "cholera", "typhoid", "malaria", "tuberculosis", "newborn", "neonatal", "maternal", "primary health", "sanitation", "hiv", "immunization", "nutrition", "anaemia"]
  },
  gulf: {
    focusLabel: "Gulf Prometric / JCI Safety Priority",
    categories: ["Medical-Surgical Nursing", "Foundations of Nursing", "Pharmacology", "Midwifery & Maternal Health"],
    keywords: ["infection", "sterilization", "isolation", "first aid", "emergency", "trauma", "shock", "burn", "surgical", "preoperative", "postoperative", "transfusion", "medication", "airway", "pain", "cardiac"]
  },
  uganda: {
    focusLabel: "Uganda UHPAB / UNMC Priority",
    categories: ["Anatomy & Physiology", "Foundations of Nursing", "Midwifery & Maternal Health", "Pharmacology"],
    keywords: ["anatomy", "physiology", "first aid", "nursing", "midwives", "unmeb", "uhpab", "malaria", "hiv", "imci", "blood", "digestive", "reproductive"]
  }
};

function scoreTopicForCountry(topic, countryKey) {
  const bp = COUNTRY_TOPIC_BLUEPRINTS[countryKey];
  if (!bp) return 0;
  let score = 0;
  const title = String(topic.title || "").toLowerCase();
  const excerpt = String(topic.excerpt || "").toLowerCase();
  const catIdx = bp.categories.indexOf(topic.category);
  if (catIdx !== -1) score += 6 - catIdx;
  for (const kw of bp.keywords) {
    if (title.includes(kw)) score += 5;
    else if (excerpt.includes(kw)) score += 2;
  }
  if (countryKey !== "uganda" && /^(module unit|unit [a-z]+-\d+)/i.test(topic.title || "")) {
    score -= 4;
  }
  if (countryKey !== "uganda" && /\buganda\b/i.test(topic.title || "")) {
    score -= 12;
  }
  return score;
}

const COUNTRY_FEATURED_PLATES = {
  "united-kingdom-nmc": [
    { src: "/assets/images/medical-illustrations/hub-uk-nmc-pathway-news2.webp", title: "NMC 4-Stage Pipeline & NEWS2 Scoring", tag: "NMC CBT · OSCE" },
    { src: "/assets/images/medical-illustrations/foundations-vital-signs-monitoring.webp", title: "Adult Observation Chart & ABCDE Escalation", tag: "NEWS2 Triggers" },
    { src: "/assets/images/medical-illustrations/medsurg-pneumonia-pleural-effusion.webp", title: "Sepsis Six, Oxygen Target & Chest Auscultation", tag: "NICE Guidelines" },
    { src: "/assets/images/medical-illustrations/ethics-medico-legal-nursing-principles.webp", title: "NMC Code: Duty of Candour & Delegation", tag: "NHS Governance" }
  ],
  "united-states-nclex": [
    { src: "/assets/images/medical-illustrations/nclex-foreign-rn-licensure-roadmap.webp", title: "CGFNS, State Board, ATT & Visa Roadmap", tag: "Foreign RN Track" },
    { src: "/assets/images/medical-illustrations/nclex-ngn-cat-question-formats.webp", title: "Next-Gen NCLEX CJMM & CAT Blueprint", tag: "NGN Exam Model" },
    { src: "/assets/images/medical-illustrations/medsurg-shock-haemorrhage-cpr.webp", title: "Critical Care Stabilization & ACLS Priorities", tag: "Physiological Integrity" },
    { src: "/assets/images/medical-illustrations/medsurg-cardiovascular-mi-hf.webp", title: "Acute Coronary Care & Haemodynamic Monitoring", tag: "Prioritization" }
  ],
  "canada-nnas-nclex": [
    { src: "/assets/images/medical-illustrations/hub-canada-nnas-rexpn.webp", title: "NNAS Advisory, CNO / BCCNM & NCLEX/REx-PN", tag: "Provincial Licensure" },
    { src: "/assets/images/medical-illustrations/psych-therapeutic-nurse-patient-erikson.webp", title: "Therapeutic Communication & Trauma-Informed Care", tag: "Cultural Safety" },
    { src: "/assets/images/medical-illustrations/pharmacology-iv-fluids-infusion.webp", title: "SI Medication Calculations & Electrolyte Safety", tag: "CNO Standard" },
    { src: "/assets/images/medical-illustrations/leadership-research-ethics.webp", title: "Scope of Practice, Autonomy & MAiD Ethics", tag: "CNA Ethics" }
  ],
  "australia-ahpra-nmba": [
    { src: "/assets/images/medical-illustrations/hub-australia-oba-isbar.webp", title: "AHPRA OBA, MCQ/OSCE & ISBAR Clinical Handover", tag: "NSQHS Standards" },
    { src: "/assets/images/medical-illustrations/safety-disaster-management-triage.webp", title: "ED Triage (ATS Categories) & Deterioration", tag: "NMBA Safety" },
    { src: "/assets/images/medical-illustrations/foundations-palliative-end-of-life-care.webp", title: "Voluntary Assisted Care & Goals of Care", tag: "Aged & Acute Care" },
    { src: "/assets/images/medical-illustrations/medsurg-stroke-cva-hemorrhage.webp", title: "Stroke Code FAST, Thrombolysis & swallow screen", tag: "NSQHS Partnering" }
  ],
  "kenya-nck": [
    { src: "/assets/images/medical-illustrations/hub-kenya-nck-pathway.webp", title: "NCK Licensure Pipeline, 3 Papers & KEMSA Protocols", tag: "NCK Licensure" },
    { src: "/assets/images/medical-illustrations/condition-malaria-smear.webp", title: "Severe Malaria, Artesunate & WHO Protocols", tag: "KEMSA / MoH" },
    { src: "/assets/images/medical-illustrations/condition-preeclampsia-placenta.webp", title: "Eclampsia & Pritchard MgSO4 Emergency Pack", tag: "Paper I & II" },
    { src: "/assets/images/medical-illustrations/paed-imci-dehydration-ors-plans.webp", title: "IMCI Paediatric Dehydration Plan A, B & C", tag: "Paediatric Paper" },
    { src: "/assets/images/medical-illustrations/immune-hiv-opportunistic-infections-pep.webp", title: "NASCOP HIV Care, Opportunistic Infections & PEP", tag: "Community Health" }
  ],
  "uganda-unmc-uhpab": [
    { src: "/assets/images/medical-illustrations/hub-uganda-unmc-pathway.webp", title: "UNMC Registration, MoH 7-Tier Referral & UCG 2023", tag: "UNMC · UHPAB" },
    { src: "/assets/images/medical-illustrations/leadership-hrm-uganda-health-policies.webp", title: "UNMC Regulation, MoH 7-Tier Referral & HRM", tag: "UCG 2023" },
    { src: "/assets/images/medical-illustrations/paed-unepi-immunization-schedule.webp", title: "UNEPI Immunization Schedule & Cold Chain", tag: "MoH Uganda" },
    { src: "/assets/images/medical-illustrations/community-phc-cbhc-home-visiting.webp", title: "VHTs, Primary Health Care & CBHC Home Visits", tag: "Community Paper" },
    { src: "/assets/images/medical-illustrations/pharmacology-antiretrovirals-hiv-cycle.webp", title: "First-Line TLD, EMTCT & Paediatric ARV Dosing", tag: "UCG Pharmacology" }
  ],
  "tanzania-tnmc": [
    { src: "/assets/images/medical-illustrations/hub-tanzania-tnmc-pathway.webp", title: "TNMC Licensure, WHO Partograph & NTLP Standards", tag: "TNMC Licensure" },
    { src: "/assets/images/medical-illustrations/who-modified-partograph-chart.webp", title: "WHO Modified Partograph & Alert/Action Lines", tag: "TNMC Midwifery" },
    { src: "/assets/images/medical-illustrations/paed-newborn-resuscitation-apgar-kmc.webp", title: "Helping Babies Breathe & Kangaroo Mother Care", tag: "Neonatal Care" },
    { src: "/assets/images/medical-illustrations/condition-tb-pneumonia-xray.webp", title: "NTLP Tuberculosis DOTS & GeneXpert Screening", tag: "STG/NEMLIT" },
    { src: "/assets/images/medical-illustrations/micro-wash-sanitation-food-housing.webp", title: "Cholera Outbreak Control, WASH & Sanitation", tag: "Public Health" }
  ],
  "gulf-dha-doh-scfhs": [
    { src: "/assets/images/medical-illustrations/hub-gulf-dha-doh-scfhs.webp", title: "Gulf Licensing: DHA, DOH, SCFHS & JCI IPSG Standards", tag: "Gulf Licensure" },
    { src: "/assets/images/medical-illustrations/hand-hygiene-who-11-steps.webp", title: "JCI IPSG Infection Control & Hand Hygiene Audit", tag: "JCI Hospital Prep" },
    { src: "/assets/images/medical-illustrations/pharmacology-parenteral-injection-angles.webp", title: "High-Alert Medication Independent Double Check", tag: "IPSG Goal 3" },
    { src: "/assets/images/medical-illustrations/safety-occupational-hazards-ppe-fire.webp", title: "OSHAD Fire Safety, Isolation & Hazardous PPE", tag: "DHA / SCFHS" },
    { src: "/assets/images/medical-illustrations/blood-transfusion-clinical-procedure.webp", title: "2-Nurse Blood Transfusion Bedside Verification", tag: "IPSG Goal 1" }
  ]
};

export default function CountryStudyHubPage({ forcedSlug = "" }) {
  const { countrySlug: paramSlug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { catalog, enrollments, addToCart, user } = useApp();
  const hasAllAccess = Boolean(user?.isAdmin) || enrollments.includes("all-access-pass");
  const allAccessItem = useMemo(() => getAllAccessCartItem(catalog?.courses || []), [catalog?.courses]);
  const targetSlug = canonicalCountrySlug(forcedSlug || paramSlug || "united-kingdom-nmc");
  const countryKey = SLUG_TO_COUNTRY_KEY[targetSlug] || null;
  const countryMeta = countryKey ? COUNTRY_META[countryKey] : null;
  const curriculum = COUNTRY_CURRICULA[targetSlug] || null;

  const [globalData, setGlobalData] = useState(null);
  const [hubsData, setHubsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialTab = searchParams.get("tab") || "notes";
  const [tab, setTab] = useState(initialTab);
  const [answers, setAnswers] = useState({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [openModule, setOpenModule] = useState(1);

  // Topics directory state (country-prioritized focus + full clinical library option)
  const [allTopics, setAllTopics] = useState([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicScope, setTopicScope] = useState("country");
  const [topicQuery, setTopicQuery] = useState("");
  const [topicCat, setTopicCat] = useState("all");
  const [topicPage, setTopicPage] = useState(1);

  // Interactive Lab & Drug converter state
  const [glucoseVal, setGlucoseVal] = useState("5.4");
  const [glucoseDir, setGlucoseDir] = useState("si-to-us");
  const [drugSearch, setDrugSearch] = useState("");

  const tabsRef = useRef(null);
  const skipNextLocationScrollRef = useRef(false);

  useEffect(() => {
    const qTab = searchParams.get("tab");
    const nextTab = qTab || "notes";
    if (nextTab !== tab) setTab(nextTab);

    if (skipNextLocationScrollRef.current) {
      skipNextLocationScrollRef.current = false;
      return;
    }

    if (qTab && !loading) {
      requestAnimationFrame(() => {
        tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else if (!qTab && !loading && window.scrollY > 100) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [searchParams, location.key, loading]);

  const switchTab = (nextTab, scrollToTabs = false) => {
    setTab(nextTab);
    skipNextLocationScrollRef.current = !scrollToTabs;
    setSearchParams(nextTab === "notes" ? {} : { tab: nextTab }, { replace: true });
    if (scrollToTabs) {
      requestAnimationFrame(() => {
        tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAnswers({});
    setSubmittedQuiz(false);
    setTopicScope("country");
    setTopicCat("all");
    setTopicQuery("");
    setTopicPage(1);
    if (!searchParams.get("tab")) setTab("notes");
    Promise.all([
      fetch("/assets/data/global-nursing.json").then((r) => (r.ok ? r.json() : { countries: [] })).catch(() => ({ countries: [] })),
      fetch("/assets/data/country-study-hubs.json").then((r) => (r.ok ? r.json() : { hubs: {} })).catch(() => ({ hubs: {} }))
    ])
      .then(([g, h]) => {
        if (!active) return;
        setGlobalData(g);
        setHubsData(h);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetSlug]);

  useEffect(() => {
    if (tab !== "topics" || allTopics.length > 0 || topicsLoading) return;
    setTopicsLoading(true);
    fetch("/assets/data/canonical-lessons-index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => setAllTopics(Array.isArray(arr) ? arr : []))
      .catch(() => {})
      .finally(() => setTopicsLoading(false));
  }, [tab, allTopics.length, topicsLoading]);

  const countryTopics = useMemo(() => {
    if (!countryMeta || allTopics.length === 0) return [];
    const scored = allTopics.map((t, idx) => ({
      t,
      idx,
      score: scoreTopicForCountry(t, countryMeta.key)
    }));
    scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
    const focused = scored.filter((x) => x.score >= 5).map((x) => x.t);
    return focused.length >= 60 ? focused.slice(0, 180) : scored.slice(0, 180).map((x) => x.t);
  }, [allTopics, countryMeta]);

  const scopedTopics = topicScope === "country" && countryTopics.length > 0 ? countryTopics : allTopics;

  const topicCategories = useMemo(() => {
    const counts = new Map();
    for (const t of scopedTopics) {
      const cat = t.category || "General Nursing";
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [scopedTopics]);

  const filteredTopics = useMemo(() => {
    const q = topicQuery.trim().toLowerCase();
    return scopedTopics.filter((t) => {
      if (topicCat !== "all" && t.category !== topicCat) return false;
      if (q) {
        const hay = `${t.title} ${t.excerpt || ""} ${t.category || ""} ${t.courseTitle || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedTopics, topicCat, topicQuery]);

  const TOPIC_PAGE_SIZE = 24;
  const totalTopicPages = Math.max(1, Math.ceil(filteredTopics.length / TOPIC_PAGE_SIZE));
  const pagedTopics = filteredTopics.slice((topicPage - 1) * TOPIC_PAGE_SIZE, topicPage * TOPIC_PAGE_SIZE);

  const countries = globalData?.countries || [];
  const country = useMemo(
    () => countries.find((c) => c.slug === targetSlug) || null,
    [countries, targetSlug]
  );
  const hub = hubsData?.hubs?.[targetSlug] || null;
  const theme = getCountryTheme(targetSlug);
  const themeKey = theme.key;
  const featuredPlates = COUNTRY_FEATURED_PLATES[targetSlug] || [];

  const [offlineSaved, setOfflineSaved] = useState(false);
  const [offlineSaving, setOfflineSaving] = useState(false);
  const [offlineMsg, setOfflineMsg] = useState("");

  useEffect(() => {
    if (!targetSlug) return;
    setOfflineMsg("");
    const urls = getCountryHubOfflineUrls(targetSlug, featuredPlates);
    isOfflinePackSaved(urls).then((res) => setOfflineSaved(Boolean(res?.saved)));
  }, [targetSlug, featuredPlates]);

  const handleToggleOfflinePack = async () => {
    const urls = getCountryHubOfflineUrls(targetSlug, featuredPlates);
    setOfflineSaving(true);
    setOfflineMsg("");
    try {
      if (offlineSaved) {
        await removeOfflinePack(urls);
        setOfflineSaved(false);
        setOfflineMsg(`Removed ${country?.country || "hub"} offline pack from device storage.`);
      } else {
        const res = await saveOfflinePack(urls);
        const savedOk = Boolean(res?.saved || (res?.savedCount || 0) > 0);
        setOfflineSaved(savedOk);
        setOfflineMsg(
          savedOk
            ? `Saved ${res?.savedCount || urls.length} ${countryMeta?.shortName || ""} hub assets (notes index, plates & exams) offline.`
            : "Offline caching is unavailable in this browser window."
        );
      }
    } catch (e) {
      console.warn("Failed to toggle offline pack", e);
      setOfflineMsg("Could not save offline right now.");
    } finally {
      setOfflineSaving(false);
    }
  };

  useEffect(() => {
    if (!country) return;
    const flagshipImg = featuredPlates[0]?.src
      ? (featuredPlates[0].src.startsWith("http") ? featuredPlates[0].src : `https://nursinguganda.com${featuredPlates[0].src}`)
      : undefined;

    setPageSeo({
      title: hub?.headline ? `${hub.headline} | Nursing Uganda` : `Becoming a Nurse in ${country.country} (${country.council}) | Nursing Uganda`,
      description: hub?.subheadline || country.summary,
      canonicalPath: countryMeta?.route || `/global-nursing/${country.slug}`,
      image: flagshipImg,
      type: "article"
    });
  }, [country, hub, featuredPlates]);

  if (loading) {
    return (
      <main className="nu-section">
        <div className="nu-container">
          <NursingLoader label="Loading Country Nursing Academy..." />
        </div>
      </main>
    );
  }

  if (!country) {
    return (
      <main className="nu-section">
        <div className="nu-container">
          <h1>Country pathway not found</h1>
          <Link to="/global-nursing" className="nu-btn nu-btn-primary">All 8 Country Pathways</Link>
        </div>
      </main>
    );
  }

  const quizItems = hub?.quiz || [];
  const quizScore = quizItems.reduce((acc, q) => (answers[q.id] === q.answerIndex ? acc + 1 : acc), 0);

  const heroImg = COUNTRY_HERO_IMAGES[targetSlug] || "/assets/images/countries/country-hero-uk.webp";
  const heroStats = hub?.highlights || [
    { label: "Regulatory Body", value: country.council },
    { label: "Licensing Exam", value: country.examRequired },
    { label: "Language Bar", value: country.languageTest },
    { label: "Lab System", value: `${country.unitSystem} · ${country.timeline}` }
  ];

  return (
    <main className={`nu-country-hub nu-hub-theme--${themeKey}`}>
      {/* Udemy-Style Clean Sub-Navigation Strip */}
      <div className="nu-hub-subnav">
        <div className="nu-hub-subnav-inner">
          <nav className="nu-hub-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/global-nursing" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <ArrowLeft size={14} /> Global Nursing Hubs
            </Link>
            <span>›</span>
            <span>{country.country}</span>
          </nav>

          <div className="nu-hub-switcher" aria-label="Switch country nursing hub">
            {COUNTRY_SWITCHER_LINKS.map((nav) => {
              const isCurrent = countryMeta?.route === nav.to;
              return (
                <Link
                  key={nav.to}
                  to={nav.to}
                  className={`nu-hub-switch-pill ${isCurrent ? "is-active" : ""}`}
                >
                  <CountryFlag code={nav.code} width={15} />
                  <span>{nav.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Udemy-Style 100% Full-Width Hero Banner with Dark Editorial Scrim & Floating White Card */}
      <div className="nu-country-hero-band">
        <section className="nu-country-hero">
          <img
            src={heroImg}
            alt={`Registered nurse working in ${country.country}`}
            width="1280"
            height="720"
            fetchPriority="high"
            className="nu-country-hero-img"
          />
          <div className="nu-country-hero-inner">
            <div className="nu-country-hero-card">
              <div className="nu-country-hero-eyebrow">
                <CountryFlag code={country.flag} width={18} />
                <span>{hub?.eyebrow || `${country.region} · ${country.examRequired.split("(")[0].trim()}`}</span>
              </div>
              <h1>{hub?.headline || `Becoming a Registered Nurse in ${country.country}`}</h1>
              <p>{hub?.subheadline || country.summary}</p>
              <div className="nu-hero-actions">
                {curriculum ? (
                  <button
                    type="button"
                    onClick={() => switchTab("curriculum", true)}
                    className="nu-btn nu-btn-primary"
                  >
                    <Layers size={16} /> Explore {curriculum.courses.length} Courses
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchTab("roadmap", true)}
                    className="nu-btn nu-btn-primary"
                  >
                    <MapPin size={16} /> View Licensure Roadmap
                  </button>
                )}
                {countryMeta && (
                  <button
                    type="button"
                    onClick={() => switchTab("topics", true)}
                    className="nu-btn nu-btn-outline"
                  >
                    <BookOpen size={15} /> {countryMeta.shortName} Study Topics
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleOfflinePack}
                  disabled={offlineSaving}
                  className="nu-btn nu-btn-outline"
                  title="Cache this hub's notes and diagrams for offline ward use"
                >
                  {offlineSaved ? (
                    <>
                      <CheckCircle2 size={15} color="#15803d" /> Saved Offline
                    </>
                  ) : (
                    <>
                      <Download size={15} /> {offlineSaving ? "Saving..." : "Save Offline"}
                    </>
                  )}
                </button>
              </div>
              {offlineMsg && (
                <div style={{ marginTop: 10, fontSize: "0.8rem", fontWeight: 600, color: offlineSaved ? "#15803d" : "#475569" }}>
                  {offlineMsg}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Quiet 4-Column Specification Strip */}
      <div className="nu-hub-stats-bar">
        <div className="nu-hub-stats-grid">
          {heroStats.map((h, i) => (
            <div key={i} className="nu-hub-stat-cell">
              <div className="nu-hub-stat-label">{h.label}</div>
              <div className="nu-hub-stat-value">{h.value}</div>
            </div>
          ))}
        </div>
      </div>

      <section className="nu-section" style={{ background: "#ffffff", paddingTop: 22 }}>
        <div className="nu-container" style={{ maxWidth: 1180 }}>
          {globalData?.disclaimer && (
            <div
              style={{
                padding: "11px 15px",
                borderRadius: 6,
                background: "#f7f9fa",
                border: "1px solid #d1d7dc",
                color: "#2d2f31",
                fontSize: "0.84rem",
                marginBottom: 18,
                display: "flex",
                alignItems: "flex-start",
                gap: 8
              }}
            >
              <ShieldCheck size={16} color="#1c1d1f" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{globalData.disclaimer}</span>
            </div>
          )}

          {/* Udemy Underlined Tab Navigation */}
          <div ref={tabsRef} className="nu-hub-tabs-row" style={{ scrollMarginTop: 84 }}>
            <div className="nu-hub-tabs-list" role="tablist" aria-label="Country hub sections">
              {hub?.sections?.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "notes"}
                  onClick={() => switchTab("notes")}
                  className={`nu-hub-tab-btn ${tab === "notes" ? "is-active" : ""}`}
                >
                  Overview &amp; Blueprint
                </button>
              )}
              {curriculum && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "curriculum"}
                  onClick={() => switchTab("curriculum")}
                  className={`nu-hub-tab-btn ${tab === "curriculum" ? "is-active" : ""}`}
                >
                  Courses &amp; Curriculum ({curriculum.modules.length})
                </button>
              )}
              {countryMeta && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "topics"}
                  onClick={() => switchTab("topics")}
                  className={`nu-hub-tab-btn ${tab === "topics" ? "is-active" : ""}`}
                >
                  {countryMeta.shortName} Study Topics
                </button>
              )}
              {(quizItems.length > 0 || curriculum) && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "practice" || tab === "quiz"}
                  onClick={() => switchTab("practice")}
                  className={`nu-hub-tab-btn ${tab === "practice" || tab === "quiz" ? "is-active" : ""}`}
                >
                  {countryMeta?.shortName ? `${countryMeta.shortName} Past Exams` : "Past Exams"} &amp; Labs
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={tab === "roadmap" || !hub}
                onClick={() => switchTab("roadmap")}
                className={`nu-hub-tab-btn ${tab === "roadmap" || !hub ? "is-active" : ""}`}
              >
                Official Roadmap
              </button>
              {curriculum?.premiumOffer && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "offers"}
                  onClick={() => switchTab("offers")}
                  className={`nu-hub-tab-btn ${tab === "offers" ? "is-active" : ""}`}
                >
                  Prep Bundle
                </button>
              )}
            </div>

            <a
              href={country.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nu-btn nu-btn-outline"
              style={{ height: 36, fontSize: "0.82rem", padding: "0 12px" }}
            >
              Official Portal: {country.council.split("(")[0].trim()} <ExternalLink size={13} />
            </a>
          </div>

          {/* Tab 1: Rich Country Home Overview (Clinical Notes + Visual Plates + Courses + Quick Tools) */}
          {tab === "notes" && (
            <div style={{ display: "grid", gap: 30, marginBottom: 28 }}>
              {hub?.sections?.length > 0 && (
                <div>
                  <LessonSections sections={hub.sections} topicTitle={country.country} headingTag="h2" disableInlineFigures />
                </div>
              )}

              {/* Curated Clinical Visual Plates Strip for this Country */}
              {(COUNTRY_FEATURED_PLATES[targetSlug] || []).length > 0 && (
                <section>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    <div>
                      <span style={{ fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--nuc-ink-on-light)" }}>
                        CURATED CLINICAL PLATES · {countryMeta?.shortName || country.country.toUpperCase()}
                      </span>
                      <h2 style={{ margin: "2px 0 0", fontSize: "1.35rem", color: "var(--nuc-ink)" }}>
                        High-Yield Diagrams &amp; {country.examRequired.split("(")[0].trim()} Flowcharts
                      </h2>
                    </div>
                    <Link to="/medical-images" style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--nuc-ink-on-light)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
                      Full Medical Atlas <ArrowRight size={14} />
                    </Link>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(235px, 1fr))", gap: 14 }}>
                    {(COUNTRY_FEATURED_PLATES[targetSlug] || []).map((plate) => (
                      <div
                        key={plate.src}
                        style={{
                          background: "var(--nuc-surface)",
                          border: "1px solid var(--nuc-border)",
                          borderRadius: 10,
                          overflow: "hidden",
                          boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
                          display: "flex",
                          flexDirection: "column"
                        }}
                      >
                        <div style={{ background: "var(--nuc-surface-sunken)", borderBottom: "1px solid var(--nuc-border-soft)", aspectRatio: "16 / 10", overflow: "hidden" }}>
                          <img
                            src={plate.src}
                            alt={plate.title}
                            loading="lazy"
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                          />
                        </div>
                        <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4 }}>
                          <span style={{ fontSize: "0.68rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--nuc-ink-on-light)" }}>
                            {plate.tag}
                          </span>
                          <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--nuc-ink)", lineHeight: 1.35 }}>
                            {plate.title}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Featured Country Specialization Courses Preview */}
              {curriculum?.courses?.length > 0 && (
                <section>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    <div>
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--nu-ink-muted)" }}>
                        {curriculum.partnerLine}
                      </span>
                      <h2 style={{ margin: "2px 0 0", fontSize: "1.35rem", color: "var(--nu-ink)" }}>
                        Featured {countryMeta?.shortName || country.country} Courses ({curriculum.courses.length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab("curriculum")}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontSize: "0.84rem",
                        fontWeight: 700,
                        color: "var(--nu-purple-text)",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4
                      }}
                    >
                      Open Full {curriculum.modules.length}-Module Syllabus <ArrowRight size={14} />
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(255px, 1fr))", gap: 16 }}>
                    {curriculum.courses.slice(0, 4).map((course) => (
                      <Link
                        key={course.id}
                        to={`${countryMeta.topicsBase}/${course.sampleTopicSlug}`}
                        className="nu-udemy-card"
                        style={{
                          textDecoration: "none",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between"
                        }}
                      >
                        <div>
                          <div style={{ aspectRatio: "16 / 9", background: "#f7f9fa", borderBottom: "1px solid #e8ecef", overflow: "hidden" }}>
                            <img
                              src={course.image || pickCountryCourseCover(course.title)}
                              alt={course.title}
                              loading="lazy"
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          </div>
                          <div style={{ padding: "14px 16px 10px" }}>
                            <div style={{ fontSize: "0.74rem", fontWeight: 600, color: "var(--nu-ink-muted)", marginBottom: 4 }}>
                              {course.provider}
                            </div>
                            <h3 style={{ margin: "0 0 6px", fontSize: "0.96rem", color: "var(--nu-ink)", lineHeight: 1.35, fontWeight: 700 }}>
                              {course.title}
                            </h3>
                            <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--nu-ink-muted)", lineHeight: 1.48 }}>
                              {course.summary}
                            </p>
                          </div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", borderTop: "1px solid #e8ecef", fontSize: "0.78rem", color: "var(--nu-ink-muted)" }}>
                          <span>{course.level} · {course.topicsCount} topics</span>
                          <span style={{ color: "var(--nu-purple-text)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                            Start <ArrowRight size={13} />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* HomePage-style 3-Card Quick Actions & Exam Tools Bento */}
              <section style={{ background: "var(--nuc-surface)", border: "1px solid var(--nuc-border)", borderRadius: 12, padding: 22 }}>
                <h2 style={{ margin: "0 0 14px", fontSize: "1.2rem", color: "var(--nuc-ink)" }}>
                  Interactive Study Tools for {country.country}
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14 }}>
                  <button
                    type="button"
                    onClick={() => switchTab("practice")}
                    style={{
                      textAlign: "left",
                      background: "var(--nuc-surface-sunken)",
                      border: "1px solid var(--nuc-border)",
                      borderRadius: 10,
                      padding: 16,
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--nuc-ink-on-light)", textTransform: "uppercase", marginBottom: 4 }}>
                      Practice &amp; Unit Converter
                    </div>
                    <div style={{ fontWeight: 700, color: "var(--nuc-ink)", fontSize: "0.96rem", marginBottom: 4 }}>
                      Quiz + SI ↔ US Lab Values
                    </div>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--nuc-ink-muted)", lineHeight: 1.45 }}>
                      Convert blood glucose ({country.unitSystem}), HbA1c, creatinine, and BAN/rINN vs USAN drug names.
                    </p>
                  </button>

                  {countryMeta && (
                    <button
                      type="button"
                      onClick={() => switchTab("topics")}
                      style={{
                        textAlign: "left",
                        background: "var(--nuc-surface-sunken)",
                        border: "1px solid var(--nuc-border)",
                        borderRadius: 10,
                        padding: 16,
                        cursor: "pointer"
                      }}
                    >
                      <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--nuc-ink-on-light)", textTransform: "uppercase", marginBottom: 4 }}>
                        Exam-Tailored Notes
                      </div>
                      <div style={{ fontWeight: 700, color: "var(--nuc-ink)", fontSize: "0.96rem", marginBottom: 4 }}>
                        {COUNTRY_TOPIC_BLUEPRINTS[countryMeta.key]?.focusLabel || `${countryMeta.shortName} Study Topics`}
                      </div>
                      <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--nuc-ink-muted)", lineHeight: 1.45 }}>
                        Search localized anatomy, pharmacology, paediatrics, OB/GYN &amp; med-surg topics.
                      </p>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => switchTab("roadmap")}
                    style={{
                      textAlign: "left",
                      background: "var(--nuc-surface-sunken)",
                      border: "1px solid var(--nuc-border)",
                      borderRadius: 10,
                      padding: 16,
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--nuc-ink-on-light)", textTransform: "uppercase", marginBottom: 4 }}>
                      Registration &amp; Timeline
                    </div>
                    <div style={{ fontWeight: 700, color: "var(--nuc-ink)", fontSize: "0.96rem", marginBottom: 4 }}>
                      Official {country.council.split("(")[0].trim()} Checklist
                    </div>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--nuc-ink-muted)", lineHeight: 1.45 }}>
                      Review step-by-step credentialing ({country.timeline}), English language scores, and documents.
                    </p>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* Tab 2: Coursera-style Courses & Expandable Multi-Module Curriculum */}
          {tab === "curriculum" && curriculum && (
            <div style={{ marginBottom: 32 }}>
              <div style={{ marginBottom: 22 }}>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--nuc-ink-muted)", marginBottom: 4 }}>
                  {curriculum.partnerLine}
                </div>
                <h2 style={{ margin: "0 0 6px", fontSize: "1.45rem", color: "var(--nuc-ink)" }}>
                  {countryMeta?.shortName} Specialization Courses ({curriculum.courses.length} Courses · {curriculum.totalHours})
                </h2>
                <p style={{ margin: 0, color: "var(--nuc-ink-muted)", fontSize: "0.92rem" }}>
                  Structured like a Coursera Professional Certificate: step through each course module and open localized clinical study notes.
                </p>
              </div>

              {/* Udemy Specialization Course Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 28 }}>
                {curriculum.courses.map((course) => (
                  <Link
                    key={course.id}
                    to={`${countryMeta.topicsBase}/${course.sampleTopicSlug}`}
                    className="nu-udemy-card"
                    style={{
                      textDecoration: "none",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between"
                    }}
                  >
                    <div>
                      <div style={{ aspectRatio: "16 / 9", background: "#f7f9fa", borderBottom: "1px solid #e8ecef", overflow: "hidden" }}>
                        <img
                          src={course.image || pickCountryCourseCover(course.title)}
                          alt={course.title}
                          loading="lazy"
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      </div>
                      <div style={{ padding: "14px 16px 10px" }}>
                        <div style={{ fontSize: "0.74rem", fontWeight: 600, color: "#6a6f73", marginBottom: 4 }}>
                          {course.provider}
                        </div>
                        <h3 style={{ margin: "0 0 6px", fontSize: "0.98rem", color: "#1c1d1f", lineHeight: 1.35, fontWeight: 700 }}>
                          {course.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: "0.83rem", color: "#6a6f73", lineHeight: 1.5 }}>
                          {course.summary}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", borderTop: "1px solid #e8ecef", fontSize: "0.78rem", color: "#6a6f73" }}>
                      <span>{course.level} · {course.topicsCount} topics</span>
                      <span style={{ color: "var(--nu-purple-text)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        Start <ArrowRight size={13} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Udemy-style Expandable Syllabus Modules */}
              <h3 style={{ margin: "0 0 12px", fontSize: "1.2rem", color: "#1c1d1f" }}>
                Full {countryMeta?.shortName} Syllabus · {curriculum.modules.length} Modules
              </h3>
              <div className="nu-accordion">
                {curriculum.modules.map((mod) => {
                  const isOpen = openModule === mod.number;
                  return (
                    <div key={mod.number} className="nu-acc-group">
                      <button
                        type="button"
                        onClick={() => setOpenModule(isOpen ? 0 : mod.number)}
                        className="nu-acc-head"
                        style={{ cursor: "pointer" }}
                      >
                        <div>
                          <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6a6f73" }}>
                            Module {mod.number} · {mod.duration}
                          </div>
                          <div style={{ fontSize: "1rem", fontWeight: 700, color: "#1c1d1f", marginTop: 2 }}>
                            {mod.title}
                          </div>
                        </div>
                        {isOpen ? <ChevronUp size={18} color="#1c1d1f" /> : <ChevronDown size={18} color="#1c1d1f" />}
                      </button>
                      {isOpen && (
                        <div style={{ padding: "12px 20px 18px", background: "#ffffff", borderTop: "1px solid #e8ecef" }}>
                          <ul style={{ margin: "0 0 14px", paddingLeft: 18, color: "#2d2f31", fontSize: "0.88rem", lineHeight: 1.65 }}>
                            {mod.outcomes.map((o, idx) => (
                              <li key={idx}>{o}</li>
                            ))}
                          </ul>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            {mod.topicSlugs.map((slug) => (
                              <Link
                                key={slug}
                                to={`${countryMeta.topicsBase}/${slug}`}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  padding: "7px 12px",
                                  borderRadius: 4,
                                  background: "#f7f9fa",
                                  border: "1px solid #d1d7dc",
                                  color: "#1c1d1f",
                                  fontSize: "0.8rem",
                                  fontWeight: 600,
                                  textDecoration: "none"
                                }}
                              >
                                <BookOpen size={13} color="var(--nu-purple-text)" />
                                {slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase())}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 3: shared 779-topic library, presented in this country's context */}
          {tab === "topics" && countryMeta && (
            <div style={{ marginBottom: 32 }}>
              <div style={{ background: "var(--nuc-surface)", border: "1px solid var(--nuc-border)", borderRadius: 12, padding: 20, marginBottom: 18 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
                    <div>
                      <h2 style={{ margin: "0 0 4px", fontSize: "1.3rem", color: "#1c1d1f" }}>
                        {topicScope === "country"
                          ? `${COUNTRY_TOPIC_BLUEPRINTS[countryMeta.key]?.focusLabel || `${countryMeta.shortName} Exam Notes`} (${filteredTopics.length})`
                          : `Full Clinical Study Library (${filteredTopics.length} Topics)`}
                      </h2>
                      <p style={{ margin: 0, fontSize: "0.86rem", color: "#6a6f73" }}>
                        Curated for <strong>{countryMeta.examBadge}</strong> with localized drug names and {countryMeta.unitLabel}.
                      </p>
                    </div>
                  <div style={{ position: "relative", minWidth: 260, flex: "1 1 280px", maxWidth: 360 }}>
                    <Search size={15} color="var(--nuc-ink-faint)" style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="search"
                      value={topicQuery}
                      onChange={(e) => {
                        setTopicQuery(e.target.value);
                        setTopicPage(1);
                      }}
                      placeholder={`Search ${countryMeta.shortName} nursing topics...`}
                      style={{ width: "100%", padding: "9px 12px 9px 34px", borderRadius: 8, border: "1px solid var(--nuc-border)", fontSize: "0.86rem" }}
                    />
                  </div>
                </div>

                {/* Exam Scope Switcher + Category Filter Chips */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12, paddingBottom: 10, borderBottom: "1px solid #e8ecef" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setTopicScope("country");
                      setTopicCat("all");
                      setTopicPage(1);
                    }}
                    className={`nu-hub-switch-pill ${topicScope === "country" ? "is-active" : ""}`}
                  >
                    {COUNTRY_TOPIC_BLUEPRINTS[countryMeta.key]?.focusLabel || `${countryMeta.shortName} Priority`} ({countryTopics.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTopicScope("all");
                      setTopicCat("all");
                      setTopicPage(1);
                    }}
                    className={`nu-hub-switch-pill ${topicScope === "all" ? "is-active" : ""}`}
                  >
                    All Clinical Topics ({allTopics.length})
                  </button>
                </div>

                {/* Category Filter Chips */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setTopicCat("all");
                      setTopicPage(1);
                    }}
                    style={{
                      padding: "5px 11px",
                      borderRadius: 999,
                      border: `1px solid ${topicCat === "all" ? "#1c1d1f" : "#d1d7dc"}`,
                      background: topicCat === "all" ? "#1c1d1f" : "#ffffff",
                      color: topicCat === "all" ? "#ffffff" : "#1c1d1f",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    All ({scopedTopics.length})
                  </button>
                  {topicCategories.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setTopicCat(c.name);
                        setTopicPage(1);
                      }}
                      style={{
                        padding: "5px 11px",
                        borderRadius: 999,
                        border: `1px solid ${topicCat === c.name ? "var(--nuc-accent)" : "var(--nuc-border)"}`,
                        background: topicCat === c.name ? "var(--nuc-accent)" : "var(--nuc-surface-sunken)",
                        color: topicCat === c.name ? "var(--nuc-on-accent)" : "var(--nuc-ink)",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer"
                      }}
                    >
                      {c.name} ({c.count})
                    </button>
                  ))}
                </div>
              </div>

              {topicsLoading ? (
                <NursingLoader label={`Loading ${countryMeta.shortName} study topics...`} />
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 14 }}>
                    {pagedTopics.map((t) => (
                      <Link
                        key={t.slug}
                        to={`${countryMeta.topicsBase}/${t.slug}`}
                        style={{
                          background: "var(--nuc-surface)",
                          border: "1px solid var(--nuc-border-soft)",
                          borderRadius: 10,
                          padding: 16,
                          textDecoration: "none",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 8
                        }}
                      >
                        <div>
                          <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--nuc-ink-faint)", marginBottom: 4 }}>
                            {t.category} · {t.readMinutes || 12} min read
                          </div>
                          <h3 style={{ margin: "0 0 6px", fontSize: "0.96rem", color: "var(--nuc-ink)", lineHeight: 1.35 }}>
                            {t.title}
                          </h3>
                          <p style={{ margin: 0, fontSize: "0.81rem", color: "var(--nuc-ink-muted)", lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                            {t.excerpt}
                          </p>
                        </div>
                        <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--nuc-ink-on-light)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                          Open {countryMeta.shortName} Notes <ArrowRight size={13} />
                        </div>
                      </Link>
                    ))}
                  </div>

                  {totalTopicPages > 1 && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, marginTop: 22 }}>
                      <button
                        type="button"
                        disabled={topicPage <= 1}
                        onClick={() => setTopicPage((p) => Math.max(1, p - 1))}
                        className="nu-btn nu-btn-outline"
                        style={{ padding: "7px 14px", fontSize: "0.82rem" }}
                      >
                        Previous
                      </button>
                      <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--nuc-ink-soft)" }}>
                        Page {topicPage} of {totalTopicPages}
                      </span>
                      <button
                        type="button"
                        disabled={topicPage >= totalTopicPages}
                        onClick={() => setTopicPage((p) => Math.min(totalTopicPages, p + 1))}
                        className="nu-btn nu-btn-outline"
                        style={{ padding: "7px 14px", fontSize: "0.82rem" }}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab 4: Country-Specific Past Exams + Practice Check + Live Unit & Drug Converter */}
          {(tab === "practice" || tab === "quiz") && (
            <div style={{ display: "grid", gap: 22, marginBottom: 28 }}>
              {countryMeta?.key && countryMeta.key !== "uganda" ? (
                <CountryPastExamsPanel
                  countryKey={countryMeta.key}
                  countryName={country.country}
                  examBadge={countryMeta.examBadge}
                />
              ) : (
                <div className="nu-udemy-box" style={{ padding: 24, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                  <div style={{ flex: "1 1 360px" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--nu-purple-text)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
                      UNMEB &amp; UHPAB Official Archive
                    </div>
                    <h2 style={{ margin: "0 0 6px", fontSize: "1.24rem", color: "#1c1d1f" }}>
                      109 Ugandan Nursing &amp; Midwifery Past Papers (2019–2025)
                    </h2>
                    <p style={{ margin: 0, fontSize: "0.88rem", color: "#6a6f73", lineHeight: 1.5 }}>
                      Open complete Section A MCQs, Section B short essays, and Section C clinical scenario marking guides with instant PDF export.
                    </p>
                  </div>
                  <Link to="/mock-exams" className="nu-btn nu-btn-primary">
                    Open 109 Uganda Past Papers <ArrowRight size={15} />
                  </Link>
                </div>
              )}

              {quizItems.length > 0 && (
                <div style={{ background: "var(--nuc-surface)", border: "1px solid var(--nuc-border)", borderRadius: 12, padding: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--nuc-ink)" }}>{country.country} Exam Practice Check</h2>
                  <small style={{ color: "var(--nuc-ink-faint)" }}>Verify your clinical reasoning against {country.council} standards.</small>
                </div>
                {submittedQuiz && (
                  <span style={{ padding: "6px 12px", borderRadius: 999, background: "var(--nuc-accent)", color: "var(--nuc-on-accent)", fontWeight: 800, fontSize: "0.84rem" }}>
                    Score: {quizScore} / {quizItems.length}
                  </span>
                )}
              </div>

              <div style={{ display: "grid", gap: 16 }}>
                {quizItems.map((q, qi) => (
                  <div key={q.id} style={{ border: "1px solid var(--nuc-border-soft)", borderRadius: 10, padding: 16 }}>
                    <strong style={{ display: "block", marginBottom: 10, color: "var(--nuc-ink)" }}>
                      {qi + 1}. {q.prompt}
                    </strong>
                    <div style={{ display: "grid", gap: 8 }}>
                      {q.options.map((opt, oi) => {
                        const chosen = answers[q.id] === oi;
                        const isRight = submittedQuiz && q.answerIndex === oi;
                        const isWrong = submittedQuiz && chosen && q.answerIndex !== oi;
                        return (
                          <button
                            key={oi}
                            type="button"
                            disabled={submittedQuiz}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                            style={{
                              textAlign: "left",
                              padding: "10px 12px",
                              borderRadius: 8,
                              border: `1.5px solid ${isRight ? "var(--nuc-ok)" : isWrong ? "var(--nuc-bad)" : chosen ? "var(--nuc-accent)" : "var(--nuc-border)"}`,
                              background: isRight ? "var(--nuc-ok-bg)" : isWrong ? "var(--nuc-bad-bg)" : chosen ? "var(--nuc-tint-bg)" : "var(--nuc-surface)",
                              color: "var(--nuc-ink)",
                              fontWeight: chosen || isRight ? 700 : 500,
                              cursor: submittedQuiz ? "default" : "pointer"
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submittedQuiz && q.rationale && (
                      <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 6, background: "var(--nuc-surface-sunken)", borderLeft: `3px solid var(--nuc-accent)`, fontSize: "0.84rem", color: "var(--nuc-ink-soft)" }}>
                        <strong>Rationale:</strong> {q.rationale}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 18, display: "flex", gap: 10 }}>
                {!submittedQuiz ? (
                  <button
                    type="button"
                    onClick={() => setSubmittedQuiz(true)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 8,
                      border: 0,
                      background: "var(--nuc-accent)",
                      color: "var(--nuc-on-accent)",
                      fontWeight: 800,
                      cursor: "pointer"
                    }}
                  >
                    Check Answers
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAnswers({});
                      setSubmittedQuiz(false);
                    }}
                    className="nu-btn nu-btn-outline"
                  >
                    Retake Practice Check
                  </button>
                )}
              </div>
                </div>
              )}

              {/* Live SI <-> US Lab & Drug Name Converter (Stay-on-Site Tool) */}
              <div style={{ background: "var(--nuc-surface)", border: "1px solid var(--nuc-border)", borderRadius: 12, padding: 24 }}>
                <h2 style={{ margin: "0 0 6px", fontSize: "1.15rem", color: "var(--nuc-ink)" }}>
                  Interactive Blood Glucose &amp; International Drug Name Converter
                </h2>
                <p style={{ margin: "0 0 16px", fontSize: "0.86rem", color: "var(--nuc-ink-muted)" }}>
                  Switch seamlessly between UK/Canada/Australia <strong>SI Units (mmol/L)</strong> and USA <strong>Conventional Units (mg/dL)</strong>, plus BNF vs USAN generic names.
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginBottom: 20, padding: 16, borderRadius: 10, background: "var(--nuc-surface-sunken)", border: "1px solid var(--nuc-border-soft)" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "var(--nuc-ink-soft)", marginBottom: 6 }}>
                      Conversion Direction
                    </label>
                    <select
                      value={glucoseDir}
                      onChange={(e) => setGlucoseDir(e.target.value)}
                      style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--nuc-border)", background: "var(--nuc-surface)", fontSize: "0.86rem" }}
                    >
                      <option value="si-to-us">SI (mmol/L) → US (mg/dL)</option>
                      <option value="us-to-si">US (mg/dL) → SI (mmol/L)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "var(--nuc-ink-soft)", marginBottom: 6 }}>
                      Enter Glucose ({glucoseDir === "si-to-us" ? "mmol/L" : "mg/dL"})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={glucoseVal}
                      onChange={(e) => setGlucoseVal(e.target.value)}
                      style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--nuc-border)", fontSize: "0.88rem" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--nuc-ink-faint)", textTransform: "uppercase" }}>
                      Converted Result
                    </span>
                    <strong style={{ fontSize: "1.25rem", color: "var(--nuc-ink)" }}>
                      {(() => {
                        const n = Number(glucoseVal);
                        if (!Number.isFinite(n) || n < 0) return "-";
                        return glucoseDir === "si-to-us"
                          ? `${(n * 18.016).toFixed(0)} mg/dL`
                          : `${(n / 18.016).toFixed(1)} mmol/L`;
                      })()}
                    </strong>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--nuc-ink)" }}>High-Yield Drug Name Equivalents (UK/AU vs USA/CA)</h3>
                  <input
                    type="search"
                    value={drugSearch}
                    onChange={(e) => setDrugSearch(e.target.value)}
                    placeholder="Filter drugs (e.g. adrenaline, paracetamol)..."
                    style={{ padding: "7px 11px", borderRadius: 8, border: "1px solid var(--nuc-border)", fontSize: "0.82rem", minWidth: 230 }}
                  />
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
                    <thead>
                      <tr style={{ background: "var(--nuc-surface-soft)", textAlign: "left" }}>
                        <th style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border)" }}>UK / Australia / Uganda</th>
                        <th style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border)" }}>USA / Canada</th>
                        <th style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border)" }}>Class &amp; Watchpoint</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DRUG_NAME_EQUIVALENTS.filter((d) => {
                        const q = drugSearch.trim().toLowerCase();
                        return !q || `${d.genericUgUkAu} ${d.usCaName} ${d.className}`.toLowerCase().includes(q);
                      }).map((d) => (
                        <tr key={d.genericUgUkAu}>
                          <td style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border-soft)", fontWeight: 700 }}>{d.genericUgUkAu}</td>
                          <td style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border-soft)", fontWeight: 700 }}>{d.usCaName}</td>
                          <td style={{ padding: "9px 10px", borderBottom: "1px solid var(--nuc-border-soft)", color: "var(--nuc-ink-muted)" }}>
                            <strong>{d.className}:</strong> {d.note}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Udemy-style Premium Exam Prep Offer */}
          {tab === "offers" && curriculum?.premiumOffer && (
            <div className="nu-udemy-box" style={{ padding: 28, marginBottom: 28 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 20 }}>
                <div style={{ flex: "1 1 360px" }}>
                  <span className="nu-badge-bestseller" style={{ display: "inline-block", marginBottom: 10 }}>
                    {curriculum.premiumOffer.badge}
                  </span>
                  <h2 style={{ margin: "0 0 10px", fontSize: "1.45rem", color: "#1c1d1f" }}>
                    {curriculum.premiumOffer.title}
                  </h2>
                  <p style={{ margin: "0 0 16px", color: "#6a6f73", fontSize: "0.92rem", lineHeight: 1.6 }}>
                    Designed for internationally educated nurses preparing for {country.examRequired}. Includes full curriculum modules, localized unit/drug guides, and mock exam practice.
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, color: "#1c1d1f", fontSize: "0.9rem" }}>
                    {curriculum.premiumOffer.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div style={{ flex: "0 1 280px", background: "#f7f9fa", border: "1px solid #d1d7dc", borderRadius: 4, padding: 20 }}>
                  <div style={{ fontSize: "0.78rem", color: "#6a6f73", fontWeight: 700 }}>
                    {hasAllAccess ? "All-Access Active" : "Full Platform All-Access Pass"}
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "6px 0 4px" }}>
                    <strong style={{ fontSize: "2rem", color: "#1c1d1f" }}>{formatUsd(allAccessItem.priceUsd)}</strong>
                    <span style={{ fontSize: "0.82rem", color: "#6a6f73" }}>
                      ({formatUgxApprox(allAccessItem.priceUsd)})
                    </span>
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "#6a6f73", marginBottom: 14 }}>
                    Covers all {catalog?.courses?.length || 85} courses, 109+ mock papers &amp; {countryMeta?.shortName} study tracks.
                  </div>
                  {hasAllAccess ? (
                    <Link
                      to="/my-learning"
                      className="nu-btn nu-btn-primary"
                      style={{ width: "100%", justifyContent: "center", marginBottom: 10 }}
                    >
                      All-Access Unlocked · Go to Learning <ArrowRight size={15} />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="nu-btn nu-btn-primary"
                      style={{ width: "100%", justifyContent: "center", marginBottom: 10 }}
                      onClick={() => {
                        addToCart(allAccessItem);
                        navigate("/checkout");
                      }}
                    >
                      Unlock Full Access · {formatUsd(allAccessItem.priceUsd)} <ArrowRight size={15} />
                    </button>
                  )}
                  <Link
                    to={`${countryMeta.route}?tab=topics`}
                    className="nu-btn nu-btn-outline"
                    style={{ width: "100%", justifyContent: "center", marginBottom: 8 }}
                  >
                    Browse {countryMeta.shortName} Study Topics
                  </Link>
                  <Link
                    to={curriculum.premiumOffer.ctaTo}
                    className="nu-btn nu-btn-outline"
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    {curriculum.premiumOffer.ctaLabel}
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Tab 6: Registration Roadmap & Docs */}
          {tab === "roadmap" && (
            <div>
              <div className="nu-udemy-box" style={{ padding: 24, marginBottom: 20 }}>
                <h2 style={{ marginTop: 0, color: "#1c1d1f", display: "flex", alignItems: "center", gap: 8 }}>
                  <MapPin size={18} color="var(--nu-purple-text)" /> Step-by-Step Registration Roadmap ({country.country})
                </h2>
                <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 10, lineHeight: 1.65 }}>
                  {(country.steps || []).map((st, idx) => (
                    <li key={idx} style={{ color: "#2d2f31" }}>{st}</li>
                  ))}
                </ol>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 20, marginBottom: 28 }}>
                <div className="nu-udemy-box" style={{ padding: 22 }}>
                  <h3 style={{ marginTop: 0, color: "#1c1d1f", display: "flex", alignItems: "center", gap: 8 }}>
                    <FileCheck2 size={17} color="var(--nu-purple-text)" /> Required Document Checklist
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, lineHeight: 1.55 }}>
                    {(country.documents || []).map((doc, i) => (
                      <li key={i} style={{ color: "#2d2f31" }}>{doc}</li>
                    ))}
                  </ul>
                </div>

                <div className="nu-udemy-box" style={{ background: "#f7f9fa" }}>
                  <h3 style={{ marginTop: 0, color: "#1c1d1f", display: "flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 size={17} color="var(--nu-purple-text)" /> Study Hubs to Prepare
                  </h3>
                  <div style={{ display: "grid", gap: 10 }}>
                    {(country.recommendedHubs || []).map((h) => (
                      <Link
                        key={h.to + h.label}
                        to={h.to}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "11px 14px",
                          borderRadius: 6,
                          background: "#ffffff",
                          border: "1px solid #d1d7dc",
                          color: "#1c1d1f",
                          fontWeight: 700,
                          fontSize: "0.86rem",
                          textDecoration: "none"
                        }}
                      >
                        <span>{h.label}</span>
                        <ArrowRight size={15} color="var(--nu-purple-text)" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <AdSlot slot="global-nursing-bottom" />
        </div>
      </section>
    </main>
  );
}
