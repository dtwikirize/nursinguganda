/**
 * 10 Signature clinical textbook color & layout systems inspired by modern
 * medical/nursing editorial covers — shared across React eBook covers (site
 * books only) and jsPDF exports.
 */

export const EBOOK_PRESET_PALETTES = {
  split_sage: {
    id: "split_sage",
    layout: "split",
    label: "1. Clinical Split-Panel (Sage & Charcoal)",
    vol: "VOL. VII",
    series: "PUBLIC HEALTH & PHC",
    isLight: true,
    primaryHex: "#F7F8F7",
    accentHex: "#709F81",
    inkHex: "#222526",
    mutedInkHex: "#52585C",
    tintHex: "#ECFDF5",
    softBlueHex: "#E2E6E5",
    primaryRgb: [20, 83, 45],
    accentRgb: [112, 159, 129],
    tintRgb: [240, 253, 244],
    softRgb: [236, 253, 245]
  },
  cardiology_mesh: {
    id: "cardiology_mesh",
    layout: "mesh",
    label: "2. Infographic Navy & Crimson",
    vol: "VOL. I",
    series: "HUMAN SYSTEMS SERIES",
    isLight: true,
    primaryHex: "#E8EEF3",
    accentHex: "#D61F26",
    secondaryHex: "#0E3A75",
    inkHex: "#0E3A75",
    mutedInkHex: "#334155",
    tintHex: "#FEF2F2",
    softBlueHex: "#EFF6FF",
    primaryRgb: [14, 58, 117],
    accentRgb: [214, 31, 38],
    tintRgb: [254, 242, 242],
    softRgb: [232, 238, 243]
  },
  wave_teal: {
    id: "wave_teal",
    layout: "wave",
    label: "3. Academic Wave-Band (White & Ocean Teal)",
    vol: "VOL. V",
    series: "ACUTE CLINICAL NURSING",
    isLight: true,
    primaryHex: "#FFFFFF",
    accentHex: "#0C6980",
    secondaryHex: "#18A5B8",
    inkHex: "#0E5B6B",
    mutedInkHex: "#475569",
    tintHex: "#F0FDFA",
    softBlueHex: "#ECFEFF",
    primaryRgb: [12, 105, 128],
    accentRgb: [24, 165, 184],
    tintRgb: [240, 253, 250],
    softRgb: [236, 254, 255]
  },
  monograph_dark: {
    id: "monograph_dark",
    layout: "dark",
    label: "4. Dark-Mode Monoline (Charcoal, Gold & Coral)",
    vol: "VOL. VIII",
    series: "MENTAL HEALTH & UNMC ETHICS",
    isLight: false,
    primaryHex: "#1A1E21",
    accentHex: "#D9B45A",
    secondaryHex: "#D94A4A",
    inkHex: "#EAECEF",
    mutedInkHex: "#D9B45A",
    tintHex: "#262B30",
    softBlueHex: "#1F2428",
    primaryRgb: [26, 30, 33],
    accentRgb: [217, 180, 90],
    tintRgb: [245, 243, 255],
    softRgb: [238, 242, 255]
  },
  cobalt_splash: {
    id: "cobalt_splash",
    layout: "frame",
    label: "5. Clinical White & Cobalt Frame",
    vol: "VOL. VI",
    series: "IPC & BEDSIDE SKILLS",
    isLight: true,
    primaryHex: "#FFFFFF",
    accentHex: "#1A7FD4",
    secondaryHex: "#09366B",
    inkHex: "#11151C",
    mutedInkHex: "#475569",
    tintHex: "#EFF6FF",
    softBlueHex: "#DBEAFE",
    primaryRgb: [9, 54, 107],
    accentRgb: [26, 127, 212],
    tintRgb: [239, 246, 255],
    softRgb: [219, 234, 254]
  },
  curved_navy: {
    id: "curved_navy",
    layout: "curved",
    label: "6. Diagonal Curved (Slate Navy & Teal)",
    vol: "VOL. IX",
    series: "CLINICAL ROUNDS SERIES",
    isLight: false,
    primaryHex: "#1E3250",
    accentHex: "#4A7B8C",
    secondaryHex: "#162238",
    inkHex: "#EDF4F8",
    mutedInkHex: "#CBD5E1",
    tintHex: "#F0F9FF",
    softBlueHex: "#E0F2FE",
    primaryRgb: [30, 50, 80],
    accentRgb: [74, 123, 140],
    tintRgb: [240, 249, 255],
    softRgb: [224, 242, 254]
  },
  frosted_tech: {
    id: "frosted_tech",
    layout: "frosted",
    label: "7. Frosted Ice-Cyan & Amber",
    vol: "VOL. X",
    series: "DIAGNOSTIC & BIOMEDICAL",
    isLight: true,
    primaryHex: "#D9ECF5",
    accentHex: "#F28D35",
    secondaryHex: "#0F2B4C",
    inkHex: "#0F2B4C",
    mutedInkHex: "#3C789E",
    tintHex: "#F4FAFD",
    softBlueHex: "#FFF7ED",
    primaryRgb: [15, 43, 76],
    accentRgb: [242, 141, 53],
    tintRgb: [244, 250, 253],
    softRgb: [255, 247, 237]
  },
  engraving_petrol: {
    id: "engraving_petrol",
    layout: "petrol",
    label: "8. Deep Petrol-Teal & Coral",
    vol: "VOL. II",
    series: "THERAPEUTICS & DOSAGE",
    isLight: false,
    primaryHex: "#0D3842",
    accentHex: "#C84B42",
    secondaryHex: "#5A8E99",
    inkHex: "#FFFFFF",
    mutedInkHex: "#A7CBD1",
    tintHex: "#ECFDF5",
    softBlueHex: "#F0FDFA",
    primaryRgb: [13, 56, 66],
    accentRgb: [200, 75, 66],
    tintRgb: [236, 253, 245],
    softRgb: [240, 253, 250]
  },
  swiss_crimson: {
    id: "swiss_crimson",
    layout: "swiss",
    label: "9. Swiss White & Arterial Crimson",
    vol: "VOL. IV",
    series: "NEWBORN & IMCI POCKETBOOK",
    isLight: true,
    primaryHex: "#F5F6F7",
    accentHex: "#C92836",
    secondaryHex: "#2B2F33",
    inkHex: "#2B2F33",
    mutedInkHex: "#5C636A",
    tintHex: "#FEF2F2",
    softBlueHex: "#FFF1F2",
    primaryRgb: [43, 47, 51],
    accentRgb: [201, 40, 54],
    tintRgb: [254, 242, 242],
    softRgb: [255, 241, 242]
  },
  pastel_seafoam: {
    id: "pastel_seafoam",
    layout: "pastel",
    label: "10. Pastel Seafoam & Blush Rose",
    vol: "VOL. III",
    series: "MATERNAL & OBSTETRIC CARE",
    isLight: true,
    primaryHex: "#4CB5BD",
    accentHex: "#E5B7BC",
    secondaryHex: "#182936",
    inkHex: "#182936",
    mutedInkHex: "#1E3A4C",
    tintHex: "#FDF2F8",
    softBlueHex: "#F0FDFA",
    primaryRgb: [24, 41, 54],
    accentRgb: [76, 181, 189],
    tintRgb: [253, 242, 248],
    softRgb: [240, 253, 250]
  }
};

const SLUG_TO_PALETTE = {
  "anatomy-physiology-high-yield-guide": "cardiology_mesh",
  "pharmacology-drug-calculations-uganda": "engraving_petrol",
  "maternal-obstetric-emergencies-midwifery": "pastel_seafoam",
  "newborn-paediatric-nursing-essentials": "swiss_crimson",
  "medical-surgical-acute-care-guide": "wave_teal",
  "infection-prevention-control-foundations": "cobalt_splash",
  "community-public-health-uganda": "split_sage",
  "mental-health-ethics-unmeb-prep": "monograph_dark"
};

export function getEbookTheme(ebook, overridePresetId = "") {
  if (overridePresetId && EBOOK_PRESET_PALETTES[overridePresetId]) {
    const base = EBOOK_PRESET_PALETTES[SLUG_TO_PALETTE[ebook?.slug] || "cardiology_mesh"];
    return {
      ...EBOOK_PRESET_PALETTES[overridePresetId],
      vol: base.vol,
      series: base.series
    };
  }
  const key = SLUG_TO_PALETTE[ebook?.slug];
  if (key && EBOOK_PRESET_PALETTES[key]) return EBOOK_PRESET_PALETTES[key];
  const vals = Object.values(EBOOK_PRESET_PALETTES);
  return vals[0];
}
