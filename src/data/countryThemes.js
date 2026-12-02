/**
 * Single source of truth for country hub visual identity.
 *
 * Uses a calm, Udemy-aligned monochrome palette (~95% crisp white, #f7f9fa,
 * #1c1d1f ink, and #d1d7dc hairline borders) with a restrained primary brand
 * accent (#8710d8 / #a137f2), so country pages feel cohesive rather than loud.
 */

const UGANDA_PALETTE = {
  cardBg: "#ffffff",
  cardBorder: "#d1d7dc",
  switchIdleBg: "#ffffff",
  switchActiveBg: "#1c1d1f",
  heroBg: "#1c1d1f",
  rail: "#d1d7dc",
  accent: "#1c1d1f",
  accentText: "#ffffff",
  inkOnLight: "#8710d8",
  inkOnDark: "#e2e8f0",
  badgeBg: "#eceb98",
  badgeText: "#3d3c0a",
  tintBg: "#f7f9fa",
  tintBorder: "#d1d7dc",
  tableHeadBg: "#f7f9fa"
};

const CLINICAL_BLUE_PALETTE = {
  ...UGANDA_PALETTE,
  inkOnLight: "#0b57d0",
  badgeBg: "#e0f2fe",
  badgeText: "#0c4a6e"
};

export const COUNTRY_THEMES = {
  "united-kingdom-nmc": { ...CLINICAL_BLUE_PALETTE, key: "uk-nhs-navy", label: "UK NMC Pathway" },
  "united-states-nclex": { ...CLINICAL_BLUE_PALETTE, key: "usa-crimson-navy", label: "USA NCLEX-RN Pathway" },
  "canada-nnas-nclex": { ...CLINICAL_BLUE_PALETTE, key: "canada-maple-ink", label: "Canada NNAS Pathway" },
  "australia-ahpra-nmba": { ...CLINICAL_BLUE_PALETTE, key: "australia-ochre-gold", label: "Australia Ahpra Pathway" },
  "kenya-nck": { ...CLINICAL_BLUE_PALETTE, key: "kenya-savanna-green", label: "Kenya NCK Pathway" },
  "uganda-unmc-uhpab": { ...UGANDA_PALETTE, key: "uganda-crane-gold", label: "Uganda UNMC Pathway" },
  "tanzania-tnmc": { ...CLINICAL_BLUE_PALETTE, key: "tanzania-ocean-blue", label: "Tanzania TNMC Pathway" },
  "gulf-dha-doh-scfhs": { ...CLINICAL_BLUE_PALETTE, key: "gulf-teal-sand", label: "UAE & Gulf Pathway" }
};

/** Canonical editorial clinical nurse photo for each country hub hero & card. */
export const COUNTRY_HERO_IMAGES = {
  "united-kingdom-nmc": "/assets/images/countries/country-hero-uk.webp",
  "united-states-nclex": "/assets/images/countries/country-hero-usa.webp",
  "canada-nnas-nclex": "/assets/images/countries/country-hero-canada.webp",
  "australia-ahpra-nmba": "/assets/images/countries/country-hero-australia.webp",
  "gulf-dha-doh-scfhs": "/assets/images/countries/country-hero-gulf.webp",
  "kenya-nck": "/assets/images/nursing-uganda-disease-assessment-learning-01.webp",
  "uganda-unmc-uhpab": "/assets/images/nursing-uganda-hero-nursing-student-skills-lab-01.webp",
  "tanzania-tnmc": "/assets/images/nursing-uganda-midwifery-newborn-care-training-01.webp"
};

/** Legacy slugs that shipped in older data/links, mapped to the canonical slug. */
export const LEGACY_COUNTRY_SLUGS = {
  "canada-nnas-rexpn": "canada-nnas-nclex",
  "uganda-unmc": "uganda-unmc-uhpab",
  "gulf-dha-moh-scfhs": "gulf-dha-doh-scfhs"
};

export function canonicalCountrySlug(slug) {
  return LEGACY_COUNTRY_SLUGS[slug] || slug;
}

export function getCountryTheme(slug) {
  return COUNTRY_THEMES[canonicalCountrySlug(slug)] || COUNTRY_THEMES["uganda-unmc-uhpab"];
}
