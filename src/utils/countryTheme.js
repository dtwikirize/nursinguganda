import { COUNTRY_CURRICULA, COUNTRY_META, SLUG_TO_COUNTRY_KEY } from "../data/countryCurricula";
import { canonicalCountrySlug, getCountryTheme } from "../data/countryThemes";

/**
 * Resolves the active country from the URL so the navbar and footer can adopt
 * that country's identity. Every country in COUNTRY_META participates; the
 * route table is derived from the metadata rather than hand-listed, so adding a
 * country needs no edit here.
 */
const ROUTE_INDEX = Object.values(COUNTRY_META).map((meta) => ({
  key: meta.key,
  slug: meta.slug,
  prefixes: [meta.route.toLowerCase(), `/global-nursing/${meta.slug}`]
}));

export function getActiveCountryContext(pathname = "") {
  const path = pathname.toLowerCase();
  const canonicalPath = path.startsWith("/global-nursing/")
    ? `/global-nursing/${canonicalCountrySlug(path.split("/")[2] || "")}`
    : path;

  const hit = ROUTE_INDEX.find((entry) =>
    entry.prefixes.some((prefix) => canonicalPath === prefix || canonicalPath.startsWith(`${prefix}/`))
  );
  if (!hit) return null;

  const meta = COUNTRY_META[hit.key];
  const theme = getCountryTheme(meta.slug);

  return {
    key: hit.key,
    meta,
    theme,
    curriculum: COUNTRY_CURRICULA[meta.slug],
    palette: {
      headerBg: "#FFFFFF",
      headerBorder: theme.rail,
      badgeBg: theme.badgeBg,
      badgeText: theme.badgeText,
      btnBg: theme.accent,
      btnText: "#FFFFFF",
      footerBg: theme.heroBg,
      footerBorder: theme.rail,
      footerAccent: theme.rail
    }
  };
}

export { SLUG_TO_COUNTRY_KEY };
