/**
 * Authoritative clinical, structural, regulatory, drug-naming, lab-unit, and
 * audit rules per country hub (excluding Uganda, which stays in assets/data/courses/).
 */

export const COUNTRY_BLUEPRINTS = {
  uk: {
    key: "uk",
    countryName: "United Kingdom",
    shortName: "UK",
    examFramework: "NMC CBT (Part A Numeracy & Part B Theory) + 10-Station UK OSCE",
    clinicalStructure: ["APIE Assessment & Clinical Recognition", "Planning & Evidence-Based Targets", "Implementation (ANTT, Safety & Intervention)", "Evaluation, NEWS2 Escalation & SBAR"],
    unitSystem: "SI",
    labStandard: "UK SI Units (mmol/L, g/L, µmol/L, kPa)",
    drugStandard: "British National Formulary (BNF): Paracetamol, Adrenaline, Noradrenaline, Salbutamol, Furosemide, Co-amoxiclav",
    authorityNames: ["NMC Code (2018)", "NICE Guidelines", "NHS NEWS2 (RCP)", "British National Formulary (BNF)", "MHRA"],
    requiredDrugTerms: { acetaminophen: "Paracetamol", epinephrine: "Adrenaline", albuterol: "Salbutamol", lidocaine: "Lignocaine" },
    forbiddenTerms: ["UNMEB", "UHPAB", "Uganda", "UCG 2023", "Health Centre III", "Health Centre IV", "VHT", "Mulago", "mg/dL (normal fasting adult without SI)"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /\bAcetaminophen\b/i,
      /\bEpinephrine\b/i,
      /\bAlbuterol\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "uk-nmc-code-2018",
        citation: "Nursing and Midwifery Council (NMC). The Code: Professional standards of practice and behaviour for nurses, midwives and nursing associates. London: NMC; 2018.",
        type: "UK Regulatory Standard",
        url: "https://www.nmc.org.uk/standards/code/"
      },
      {
        id: "uk-rcp-news2",
        citation: "Royal College of Physicians. National Early Warning Score (NEWS) 2: Standardising the assessment of acute-illness severity in the NHS. London: RCP; 2017.",
        type: "NHS Clinical Guideline",
        url: "https://www.rcplondon.ac.uk/projects/outputs/national-early-warning-score-news-2"
      },
      {
        id: "uk-bnf-nice",
        citation: "Joint Formulary Committee. British National Formulary (BNF) & NICE Evidence-Based Clinical Guidelines. London: BMJ Group & Pharmaceutical Press; 2024.",
        type: "UK Formulary & Guideline",
        url: "https://bnf.nice.org.uk/"
      }
    ]
  },
  usa: {
    key: "usa",
    countryName: "United States",
    shortName: "USA",
    examFramework: "Next-Gen NCLEX-RN (NGN) 6-Step Clinical Judgment Measurement Model (CJMM)",
    clinicalStructure: ["Recognize Cues (Focused Assessment & US Labs)", "Analyze Cues & Prioritize Hypotheses (ABCs / Maslow)", "Generate Solutions & Delegation (RN / LPN / UAP)", "Take Action & Evaluate Outcomes"],
    unitSystem: "US",
    labStandard: "US Conventional Units (mg/dL, mEq/L, g/dL, °F)",
    drugStandard: "USAN Generic Names: Acetaminophen, Epinephrine, Norepinephrine, Albuterol, Lidocaine, Furosemide",
    authorityNames: ["NCSBN NGN CJMM", "ANA Scope & Standards", "CDC", "AHA ACLS/BLS", "The Joint Commission"],
    requiredDrugTerms: { paracetamol: "Acetaminophen", adrenaline: "Epinephrine", salbutamol: "Albuterol", lignocaine: "Lidocaine" },
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /\bParacetamol\b/i,
      /\bAdrenaline\b/i,
      /\bSalbutamol\b/i,
      /\bLignocaine\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "usa-ncsbn-ngn",
        citation: "National Council of State Boards of Nursing (NCSBN). Next Generation NCLEX (NGN) RN Test Plan & Clinical Judgment Measurement Model. Chicago: NCSBN; 2023.",
        type: "US Licensure Blueprint",
        url: "https://www.ncsbn.org/nclex.page"
      },
      {
        id: "usa-ana-standards",
        citation: "American Nurses Association (ANA). Nursing: Scope and Standards of Practice & Principles for Nursing Documentation. Silver Spring (MD): ANA; 2021.",
        type: "US Nursing Standard",
        url: "https://www.nursingworld.org/"
      },
      {
        id: "usa-cdc-aha",
        citation: "Centers for Disease Control and Prevention (CDC) & American Heart Association (AHA). Clinical Infection Prevention and Emergency Care Guidelines. Atlanta/Dallas; 2024.",
        type: "US Clinical Guideline"
      }
    ]
  },
  canada: {
    key: "canada",
    countryName: "Canada",
    shortName: "Canada",
    examFramework: "NNAS Advisory & Entry-to-Practice Competencies (NCLEX-RN / REx-PN)",
    clinicalStructure: ["Holistic Entry-to-Practice Assessment", "Clinical Reasoning & Interprofessional Care Plan", "Therapeutic Interventions & Safety (Canadian SI)", "Relational Care, Cultural Safety & Outcome Evaluation"],
    unitSystem: "SI",
    labStandard: "Canadian SI Units (mmol/L, µmol/L, g/L, °C)",
    drugStandard: "Health Canada / ISMP Canada Approved Names (Acetaminophen / Epinephrine / Furosemide)",
    authorityNames: ["CNO / BCCNM / CRNA Standards", "CNA Code of Ethics", "Health Canada / ISMP Canada", "Registered Nurses' Association of Ontario (RNAO)"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "ca-cna-ethics",
        citation: "Canadian Nurses Association (CNA). Code of Ethics for Registered Nurses & Entry-Level Competencies. Ottawa: CNA; 2017.",
        type: "Canadian Nursing Standard",
        url: "https://www.cna-aiic.ca/"
      },
      {
        id: "ca-ismp-health-canada",
        citation: "Institute for Safe Medication Practices Canada (ISMP Canada) & Health Canada. High-Alert Medication & SI Laboratory Safety Bulletins. Toronto: ISMP Canada; 2024.",
        type: "Canadian Safety Authority"
      }
    ]
  },
  australia: {
    key: "australia",
    countryName: "Australia",
    shortName: "Australia",
    examFramework: "Ahpra / NMBA Outcomes-Based Assessment (OBA: NCLEX-RN + OSCE) & NSQHS",
    clinicalStructure: ["Primary Survey & Recognising Acute Deterioration (NSQHS Std 8)", "Clinical Reasoning & ISBAR Communication (NSQHS Std 6)", "Medication & Procedural Safety (NSQHS Std 4 · Australian PBS)", "Person-Centred Evaluation & Cultural Safety"],
    unitSystem: "SI",
    labStandard: "Australian SI Units (mmol/L, g/L, µmol/L)",
    drugStandard: "Australian Approved Names (Paracetamol, Adrenaline, Salbutamol, Lignocaine)",
    authorityNames: ["NMBA Registered Nurse Standards for Practice", "ACSQHC NSQHS Standards (2nd ed.)", "Australian Therapeutic Guidelines (eTG)", "Australian Commission on Safety & Quality"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /\bAcetaminophen\b/i,
      /\bEpinephrine\b/i,
      /\bAlbuterol\b/i,
      /\bLidocaine\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "au-nmba-standards",
        citation: "Nursing and Midwifery Board of Australia (NMBA). Registered Nurse Standards for Practice & Code of Conduct. Melbourne: Ahpra; 2016.",
        type: "Australian Regulatory Standard",
        url: "https://www.nursingmidwiferyboard.gov.au/"
      },
      {
        id: "au-acsqhc-nsqhs",
        citation: "Australian Commission on Safety and Quality in Health Care (ACSQHC). National Safety and Quality Health Service (NSQHS) Standards (2nd ed.). Sydney: ACSQHC; 2021.",
        type: "Australian Safety Standard",
        url: "https://www.safetyandquality.gov.au/"
      }
    ]
  },
  gulf: {
    key: "gulf",
    countryName: "UAE & Gulf",
    shortName: "UAE / Gulf",
    examFramework: "DHA / DOH / SCFHS Prometric CBT & JCI International Patient Safety Goals (IPSG 1–6)",
    clinicalStructure: ["Acute Presentation & Rapid IPSG Verification", "Prometric Differential Priority & Lab Triggers", "JCI Bedside Intervention & High-Alert Double Check", "Escalation, Infection Isolation & Family Education"],
    unitSystem: "SI",
    labStandard: "Gulf SI Units (mmol/L, g/dL, µmol/L, °C)",
    drugStandard: "UAE MOHAP / Saudi FDA Approved Generic Formularies (WHO & BNF/USAN Dual Awareness)",
    authorityNames: ["Dubai Health Authority (DHA)", "Department of Health Abu Dhabi (DOH)", "Saudi Commission for Health Specialties (SCFHS)", "Joint Commission International (JCI) IPSG"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "gulf-jci-ipsg",
        citation: "Joint Commission International (JCI). Accreditation Standards for Hospitals: International Patient Safety Goals (IPSG 1–6). Oakbrook Terrace: JCI; 2024.",
        type: "JCI Hospital Standard"
      },
      {
        id: "gulf-dha-scfhs",
        citation: "Dubai Health Authority (DHA) & Saudi Commission for Health Specialties (SCFHS). Nursing Specialist Prometric Examination Blueprint & Clinical Protocols. Dubai/Riyadh; 2024.",
        type: "Gulf Licensure Standard"
      }
    ]
  },
  kenya: {
    key: "kenya",
    countryName: "Kenya",
    shortName: "Kenya",
    examFramework: "Nursing Council of Kenya (NCK) KRCHN / BScN Licensure & KEMSA Protocols",
    clinicalStructure: ["Clinical Assessment & NCK Diagnosis", "Kenya MoH / KEMSA Investigation Thresholds", "First-Line Management & Emergency Resuscitation", "County Facility Referral, Nursing Care & Prevention"],
    unitSystem: "SI",
    labStandard: "Kenyan SI Units (mmol/L, g/dL, °C)",
    drugStandard: "Kenya Essential Medicines List (KEML) & WHO Generic Naming",
    authorityNames: ["Nursing Council of Kenya (NCK)", "Ministry of Health Kenya Clinical Guidelines", "KEMSA / NASCOP", "WHO Integrated Guidelines"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "ke-nck-syllabus",
        citation: "Nursing Council of Kenya (NCK). Scope of Practice & Licensure Examination Competencies for Registered Nurses. Nairobi: NCK; 2023.",
        type: "Kenyan Regulatory Standard"
      },
      {
        id: "ke-moh-guidelines",
        citation: "Ministry of Health Republic of Kenya. Clinical Guidelines for Management and Referral of Common Conditions & Kenya Essential Medicines List. Nairobi: MoH Kenya; 2023.",
        type: "Kenya National Guideline"
      }
    ]
  },
  tanzania: {
    key: "tanzania",
    countryName: "Tanzania",
    shortName: "Tanzania",
    examFramework: "Tanzania Nursing and Midwifery Council (TNMC) Licensure & STG/NEMLIT",
    clinicalStructure: ["Clinical Recognition & Assessment", "TNMC Differential & Diagnostic Checks", "Standard Treatment Guidelines (STG/NEMLIT) Care", "Regional Referral, Ward Monitoring & Community Control"],
    unitSystem: "SI",
    labStandard: "Tanzanian SI Units (mmol/L, g/dL, °C)",
    drugStandard: "Tanzania Standard Treatment Guidelines (STG) & NEMLIT WHO Generic Names",
    authorityNames: ["Tanzania Nursing and Midwifery Council (TNMC)", "Ministry of Health Tanzania STG & NEMLIT", "NTLP Tanzania", "WHO Africa Guidelines"],
    forbiddenPatterns: [
      /\bUNMEB\b/i,
      /\bUHPAB\b/i,
      /\bUganda\b/i,
      /\bUCG\b/i,
      /\bHealth Centre\s*(II|III|IV)\b/i,
      /\bVHTs?\b/i,
      /Added as per user/i,
      /\(Core Reference\)/i
    ],
    defaultReferences: [
      {
        id: "tz-tnmc-standards",
        citation: "Tanzania Nursing and Midwifery Council (TNMC). Professional Standards, Ethics & National Nursing Licensure Examination Framework. Dodoma: TNMC; 2023.",
        type: "Tanzanian Regulatory Standard"
      },
      {
        id: "tz-moh-stg",
        citation: "Ministry of Health United Republic of Tanzania. Standard Treatment Guidelines and National Essential Medicines List for Tanzania (STG/NEMLIT). Dodoma: MoH Tanzania; 2021.",
        type: "Tanzania National Guideline"
      }
    ]
  }
};
