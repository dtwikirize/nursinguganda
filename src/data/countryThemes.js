/**
 * Single source of truth for country hub visual identity.
 *
 * One palette per country, keyed by the canonical country slug. Every surface
 * (React hub page, country topic pages, static SEO stubs, CSS note themes)
 * resolves colour from here so a country can never half-change identity again.
 *
 * Token contract
 *   heroBg       dark hero background; always carries #ffffff text
 *   rail         bright flag/regulator accent; 2-4px rules, markers, underlines only
 *   accent       dark solid used as button/active-tab background with white text
 *   inkOnLight   same hue, darkened to clear 4.5:1 on white (icons, table lead text)
 *   inkOnDark    same hue, lifted to clear 4.5:1 on the dark surface
 *   tintBg/Border light notice surface
 *   tableHeadBg  clinical table header fill (white text + rail underline)
 */

const base = {
  cardBg: "rgba(9, 9, 11, 0.42)",
  cardBorder: "rgba(255, 255, 255, 0.16)",
  switchIdleBg: "rgba(9, 9, 11, 0.28)",
  badgeText: "#FFFFFF",
  accentText: "#FFFFFF"
};

export const COUNTRY_THEMES = {
  "united-kingdom-nmc": {
    ...base,
    key: "uk-nhs-navy",
    label: "NHS Navy",
    heroBg: "#0A1F44",
    rail: "#005EB8",
    accent: "#0A1F44",
    inkOnLight: "#005EB8",
    inkOnDark: "#6FB3F2",
    badgeBg: "#005EB8",
    switchActiveBg: "#005EB8",
    tintBg: "#EEF4FC",
    tintBorder: "#C7DCF3",
    tableHeadBg: "#0A1F44"
  },
  "united-states-nclex": {
    ...base,
    key: "usa-crimson-navy",
    label: "Crimson & Federal Navy",
    heroBg: "#991B1B",
    rail: "#0A2342",
    accent: "#7F1521",
    inkOnLight: "#991B1B",
    inkOnDark: "#F08C8C",
    badgeBg: "#0A2342",
    switchActiveBg: "#0A2342",
    tintBg: "#FDF2F2",
    tintBorder: "#F3C9C9",
    tableHeadBg: "#0A2342"
  },
  "canada-nnas-nclex": {
    ...base,
    key: "canada-maple-ink",
    label: "Maple on Ink",
    heroBg: "#14181D",
    rail: "#C8102E",
    accent: "#14181D",
    inkOnLight: "#C8102E",
    inkOnDark: "#FF8A94",
    badgeBg: "#C8102E",
    switchActiveBg: "#C8102E",
    tintBg: "#FAF3F4",
    tintBorder: "#E8C9CF",
    tableHeadBg: "#14181D"
  },
  "australia-ahpra-nmba": {
    ...base,
    key: "australia-ochre-gold",
    label: "Outback Ochre & Wattle",
    heroBg: "#8A3B12",
    rail: "#FFB81C",
    accent: "#6E2F0E",
    inkOnLight: "#A14616",
    inkOnDark: "#F0A878",
    badgeBg: "#6E2F0E",
    switchActiveBg: "#6E2F0E",
    tintBg: "#FDF4E8",
    tintBorder: "#F0D9B4",
    tableHeadBg: "#6E2F0E"
  },
  "kenya-nck": {
    ...base,
    key: "kenya-savanna-green",
    label: "Savanna Green & Maasai Red",
    heroBg: "#046A38",
    rail: "#BB0000",
    accent: "#04492A",
    inkOnLight: "#046A38",
    inkOnDark: "#5FD39B",
    badgeBg: "#04492A",
    switchActiveBg: "#04492A",
    tintBg: "#ECF7F1",
    tintBorder: "#BFE3D1",
    tableHeadBg: "#04492A"
  },
  "uganda-unmc-uhpab": {
    ...base,
    key: "uganda-crane-gold",
    label: "Crested Crane Gold",
    heroBg: "#1A1208",
    rail: "#F2C200",
    accent: "#1A1208",
    inkOnLight: "#8A6A00",
    inkOnDark: "#F2C200",
    badgeBg: "#F2C200",
    badgeText: "#1A1208",
    switchActiveBg: "rgba(242, 194, 0, 0.26)",
    tintBg: "#FDF7E6",
    tintBorder: "#EBD79B",
    tableHeadBg: "#1A1208"
  },
  "tanzania-tnmc": {
    ...base,
    key: "tanzania-ocean-blue",
    label: "Indian Ocean Blue",
    heroBg: "#0C6291",
    rail: "#FDC500",
    accent: "#084B6E",
    inkOnLight: "#0C6291",
    inkOnDark: "#6FC2EE",
    badgeBg: "#084B6E",
    switchActiveBg: "#084B6E",
    tintBg: "#EAF4FA",
    tintBorder: "#BBD9EA",
    tableHeadBg: "#084B6E"
  },
  "gulf-dha-doh-scfhs": {
    ...base,
    key: "gulf-teal-sand",
    label: "Gulf Teal & Desert Sand",
    heroBg: "#0E6E73",
    rail: "#D9B45B",
    accent: "#0A5155",
    inkOnLight: "#0E6E73",
    inkOnDark: "#6FD1D6",
    badgeBg: "#0A5155",
    switchActiveBg: "#0A5155",
    tintBg: "#EAF5F5",
    tintBorder: "#BBDCDE",
    tableHeadBg: "#0A5155"
  }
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
