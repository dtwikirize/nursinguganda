# Nursing Uganda (`nursinguganda.com`) — Live Project Status

_Last Updated: 2026-12-01 EAT_

## ⏸️ Medical Image Generation Status (Cleanly Paused)
Curriculum diagram regeneration is **paused on hold** after completing **8 major clinical domains** + **NCLEX & Global Pathway visuals** (`149` verified plates in `assets/data/medical-images.json`, `0` missing files).

### 📥 Wikiversity / Blausen Plate Import (Active)
The atlas is no longer limited to in-house artwork. `scripts/fetch_wikiversity_plates.js` imports the **Medical gallery of Blausen Medical 2014** — published in the WikiJournal of Medicine on **Wikiversity** (`https://en.wikiversity.org/`) and hosted on Wikimedia Commons — into `assets/images/wikiversity/`, with the manifest at `assets/data/wikiversity-plates.json`.

- Source set: `1,041` files scanned (`802` English-labelled + `239` language-neutral); **`999` active** after `1` unfree licence, `21` excluded by review (`8` initial filename-filtered + `13` visual contact-sheet exclusions), and format-variant de-duplication.
- Licence is **mixed**, read per file from the Commons API: `634` CC BY-SA 4.0, `358` CC BY 3.0, `15` CC BY-SA 3.0, plus a handful of CC0/PD. Roughly **two thirds are share-alike.** Anything not positively identifiable as free is skipped.
- All of them allow commercial reuse, so these plates may be redistributed through **course lessons and downloadable notes**, not just free pages — provided the credit travels with the image.
- **Share-alike caveat:** redrawing, re-labelling, cropping or compositing a `BY-SA` plate creates an adaptation that must itself be released `BY-SA`. Dropping an unmodified plate into a lesson does not. Check the plate’s `license` before feeding it to `plate_factory.js`.
- Review workflow: `assets/data/wikiversity-excluded.txt` (ids to drop) + `scripts/review_wikiversity_sheets.js` (labelled contact sheets).
- `src/components/PlateAttribution.jsx` renders the required author / licence / source / changes line. Plates with no `license` field (all in-house work) render nothing.
- Full terms and obligations: **`IMAGE-SOURCES.md`**.

### ✅ Wikiversity Plates — Lesson, eBook, NCLEX & Exam Rationale Integration (Completed)

- **Course notes (`assets/data/courses/`):** `1,068` curated Wikiversity figures inserted across `59` courses (`521` lesson instances / `231` unique lessons, `241` unique plates) via `notes-section-curator` agents and `scripts/notes_image_curator.js`.
- **eBooks & NCLEX-RN notes:** `375` Wikiversity figures inserted across `49` textbooks (`assets/data/books/`) plus `6` figures in `assets/data/nclex-rn-course.json` (`361` unique Wikiversity plates active site-wide, `0` missing files, `0` unattributed).
- **Exam rationales (`src/utils/questionPlateMatcher.js`):** Wired `941` imported plates via a lazily fetched side index (`assets/data/wikiversity-question-index.json`, built by `scripts/build_question_plate_index.js`) across `NclexRnExamsPage`, `NclexRnPlayerPage`, and `FreeQuizzesPage`. Curated `HIGH_YIELD_PLATES` stay ahead on ties (`327` curated + `72` imported = `399/590` questions matched at `67.6%`, `0` fabricated `clinicalPearl` text).
- **Manual foreign-language review:** Audited all `26` `review-sheets/` contact sheets by eye and excluded `13` additional non-English plates (Catalan, Arabic, Ido, Russian, French, German, Vietnamese, Spanish, Hebrew, Latvian, Ukrainian) in `assets/data/wikiversity-excluded.txt`, leaving `999` verified English/neutral plates.
- **Attribution enforcement:** `LessonSections` in `src/components/TopicVisuals.jsx` renders `<PlateAttribution compact />` directly below every `{ type: "figure" }` block carrying `attribution.license`.
- **Atlas filter:** `/medical-images?source=wikiversity` filters directly to the imported plates.

### ⏳ Pending — Wikiversity Plates (Remaining Verification)

- **Visual check of the gallery at scale.** `/medical-images` (`1,148` tiles: `149` curated + `999` Wikiversity) — verify grid rendering in live browser pane.
- **Share-alike before compositing.** Roughly two thirds of the imported plates are `CC BY-SA`. Redrawing, re-labelling, cropping or compositing one through `plate_factory.js` produces an adaptation that must itself ship `BY-SA`. Check the plate’s `license` field first. See `IMAGE-SOURCES.md`.

### ✅ Completed & Pushed Visual Modules (Latest First)
- **NCLEX-RN Hero & Global Country Pathway Plates (`6` filled-shape visuals + `nclex-rn-hero-bg.webp`)**: `nclex-foreign-rn-licensure-roadmap.webp`, `nclex-ngn-cat-question-formats.webp`, `nclex-24week-curriculum-value-map.webp`, `hub-uk-nmc-pathway-news2.webp`, `hub-canada-nnas-rexpn.webp`, `hub-australia-oba-isbar.webp`.
- **Microbiology, WASH, STI/HIV & Immunology (`8` plates across `127` lessons, `6` eBook chapters — `0b001640`)**: Chain of infection, bacterial cell/Gram stain, WASH/food safety, urethral/vaginal discharge/PID, genital ulcers/syphilis/chancroid/buboes, innate/adaptive B & T cells, lymphatic system/Hodgkin/splenomegaly, HIV/AIDS CD4 OIs & 72h PEP.
- **Mental Health & Clinical Neurology (`12` plates across `152` lessons, `5` eBook chapters — `42f59b10`)**: Therapeutic communication/Erikson, Biopsychosocial/MSE, Mood/Bipolar/Suicide Safety, Anxiety/PTSD/Panic, Schizophrenia/Catatonia/Violence Care, Substance Use/Alcohol Withdrawal, Brain Lobes/GCS/Neuro Exam, Autonomic Nervous System, Cranial Nerves (CN V/VII), Epilepsy/Status Epilepticus First Aid, Stroke/CVA/ICH, Parkinson's/Alzheimer's, Spinal Cord/Myelitis/Polio/Tetanus.
- **Leadership, Research, Ethics, Safety & Fundamentals (`12` plates across `452` lessons — `390bfcb8`, `0aec73fb`)**: Nursing Process ADPIE, Vital Signs Assessment, Pain & WHO Ladder, Palliative & End-of-Life Care, Medico-Legal Ethics, Management & Delegation, Uganda Health Policies & MoH 7-Tier Referral, Nursing Research Designs, Occupational Hazards/PPE/Fire, Disaster Triage, PHC/CBHC Home Visiting, Informatics & Health Entrepreneurship.
- **Medical-Surgical & Pathology (`15` plates across `231` lessons — `39b5d35f`)**: Cardiovascular MI/HF, Hypertension/DVT, Stroke/ICH, Asthma/COPD, Pneumonia/Pleural Effusion, Kidney Stones/Renal Failure, UTI/Catheterization, Haematology/Sickle/Transfusion, Endocrine/Goitre/Diabetes, Meningitis/Lumbar Puncture, Eye/Glaucoma/Cataract, ENT/Otitis/Tonsillitis, Shock/Haemorrhage/CPR, Wound/Gangrene Dressing, NTDs (Filariasis/Schistosomiasis).
- **Paediatrics & Child Health (`8` plates)**: UNEPI Immunization Cold Chain, IMCI Dehydration Plans A/B/C, Kwashiorkor vs Marasmus Malnutrition, Measles Clinical Presentation, Neonatal Jaundice/Phototherapy, Newborn Resuscitation/APGAR/KMC, Varicella vs Scabies Rashes, Nephrotic vs Nephritic Syndrome.
- **Pharmacology (`12` plates)**, **Digestive System (`11` plates)**, and **Anatomy & Cellular Foundations (`15`+ plates)**.

### ✅ Completed Illustration Queues (`NU-PLATE-MINIMAL-V2`)
1. **Gynaecology & Reproductive Health (`174` total JSON references — DONE)**:
   - Standardized & visually verified all `7` targets: `uterus-fallopian-tubes-cervix.webp`, `female-reproductive-internal-external-organs.webp`, `menstrual-cycle-ovarian-endometrial.webp`, `male-reproductive-system-anatomy.webp`, `ectopic-pregnancy-implantation-sites.webp`, `female-perineum-external-genitalia.webp`, `female-breast-mammary-gland.webp`.
2. **Legacy Organ Overviews (`187` total JSON references — DONE)**:
   - Verified & standardized all `6` targets (`heart-cardiovascular.webp`, `lungs-respiratory.webp`, `kidney-renal-nephron.webp`, `inline-types-of-bones.webp`, `endocrine-glands.webp`, `eye-ear-sensory.webp`) on uniform `1280×800` `#f8fafc` canvases.
3. **Clinical Skills & Midwifery Tail (`67` total JSON references — DONE)**:
   - Standardized & verified all `8` targets (`nasogastric-tube-insertion-feeding.webp`, `second-third-stage-labour-mechanics.webp`, `surgical-wound-sutures-closures.webp`, `episiotomy-incision-types.webp`, `hospital-waste-segregation-bins.webp`, `breastfeeding-attachment-latch.webp`, `patient-positioning-supine-prone-sims.webp`, `lower-limb-skin-traction.webp`).

---

## ✅ Latest Platform Upgrades on `main` (2026-11-26)
- **NCLEX-RN First-Page & Hero Upgrade (`NclexRnAcademyPage.jsx`, `NclexRnExamsPage.jsx`, `nclex-rn-hero-bg.webp`)**: Added atmospheric clinical hero image backdrop, `3` Value-for-Money / 24-Week / Foreign RN summary cards, `3` filled-shape visual diagrams, interactive **24-Week Master Study Tracker Table** (Saunders, Kaplan Decision-Tree & LaCharity PDA aligned), and **Foreign-Trained RN Process, Regulatory Fees & US Visas (`EB-3` vs `H-1B`) Table** inside the `$99` Academy landing experience.
- **HomePage-Grade Country Hubs & Varied Clinical Blueprints (`CountryStudyHubPage.jsx`, `country-study-hubs.json`, `TopicVisuals.jsx`)**:
  - Upgraded `/nursing-uk`, `/nursing-usa`, `/nursing-canada`, `/nursing-australia`, and `/global-nursing/*` with country-specific hero photography + gradient scrims, full 8-country flag switcher, HomePage-style regulatory trust strip, 4-card curated Country Visual Atlas strip, featured Specialization Course preview cards on the overview tab, and 3-column Quick Study Tools Bento.
  - Broke note uniformity across all 8 hubs using custom `figure`, `cards`, `callout`, `diagram`, `table`, and `bullet` clinical blocks (`NEWS2` scoring table & Sepsis Six for UK; `4-Step Foreign RN Roadmap` & `CJMM/EAT` for USA; Provincial Colleges `CNO/BCCNM/CRNA/OIIQ` table & MAiD/Cultural Safety for Canada; `OBA/ISBAR` & `NSQHS 1-8` table for Australia; Paper I/II & Pritchard MgSO4 for Kenya; `MoH 7-Tier Referral` & UCG 2023 regimens for Uganda; TNMC & STG/NEMLIT for Tanzania; DHA/DOH/MOHAP/SCFHS portals & JCI IPSG for Gulf).
- **AdSense Placeholder Slots Hidden (`AdSlot.jsx` — `10d8e948`)**: Disabled placeholder display boxes site-wide (`SHOW_AD_SLOTS = false`) until live monetization is enabled.

---

## ✅ Deployed Core Platform Architecture
- **PayPal Webhook ID Set Live in Hostinger hPanel**: `PAYPAL_WEBHOOK_ID = 7J9235288Y8565939` saved alongside all 16 existing Hostinger Environment Variables (`17/17` total intact), matched to `POST /api/paypal-webhook` (`PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`).
- **Global Nursing Licensure & Registration Hub (`/global-nursing`, `/global-nursing/:countrySlug`, `global-nursing.json`)**: 8 dedicated SEO country licensing roadmaps (Uganda UNMC/UHPAB, Kenya NCK, Tanzania TNMC, UK NMC CBT & OSCE, USA CGFNS & NCLEX-RN, Canada NNAS, Australia AHPRA/NMBA, UAE & Saudi DHA/DOH/SCFHS) with exams, language thresholds, timelines, and `779` localized study topics per country hub.
- **SI ↔ US Conventional Unit Toggle (`labUnits.js`, `ClinicalToolsPage.jsx`, `MockExamsPage.jsx`, `CountryStudyHubPage.jsx`)**: Instant interactive switcher between SI (`mmol/L`, `°C`, `µmol/L`, `g/L`) and US NCLEX (`mg/dL`, `°F`, `g/dL`) values plus BAN/rINN vs USAN drug equivalents.
- **8 Printable Nursing Ward & Logbook PDF Templates (`/templates`, `ClinicalToolsPage.jsx`, `pdfExport.js`)**: Direct binary `.pdf` downloads for NANDA-I 6-Column Care Plan, WHO Modified Partograph, SBAR Handover, SOAP/SOAPIE Note, 24h Fluid Balance, Ward Vitals MEWS/PEWS, Drug Kardex MAR, and UNMEB Practical Case Logbook.
- **Option 4 Navy Open `NU` Logo (`nursing-uganda-logo-light.svg`, `nursing-uganda-logo-dark.svg`)**: Compact `#0F2942` Navy **N** + `#A137F2` Purple **U**.
- **Uganda & Global Nursing SEO (`index.html`, `RouteSeo.jsx`, `generate_seo_pages.js`, `sitemap.xml`, `server.js`)**: Dynamic per-route metadata, OpenGraph/Twitter cards, `FAQPage` & `EducationalOrganization` JSON-LD, pre-rendered course & eBook SEO pages.
- **Multi-Color Textbook Covers & Colored PDF eBooks (`ebookThemes.js`, `EbookCover.jsx`, `pdfExport.js`)**: 8 specialty editorial textbook covers & direct `.pdf` binary downloads.
- **UNMEB & UHPAB 109+ Past Papers Archive (`unmeb-essay-papers.json`, `MockExamsPage.jsx`)** + **1,079+ A–Z Medical Dictionary (`dictionary.json`)** + **`146` Studio Medical Instruments (`InstrumentsPage.jsx`)** + **WebMCP (`POST /mcp`, `/llms.txt`)** + **`found 0 vulnerabilities` Hostinger Node dependencies**.

## ✅ Operational / Production Status
- `PAYPAL_MODE = live` configured in Hostinger Environment Variables for live billing.
- Optional: Enable Hostinger Antigravity MCP connector (`npx -y @hostinger/mcp`) via hPanel OAuth when ready to automate deployments.
