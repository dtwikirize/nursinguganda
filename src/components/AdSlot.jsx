import React, { useEffect, useRef } from "react";

const CONSENT_KEY = "nu_cookie_consent_v1";

function resolveAdsenseClient() {
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="google-adsense-account"]');
    const content = meta?.getAttribute("content")?.trim() || "";
    if (/^ca-pub-\d+$/.test(content)) return content;
  }
  const envClient = (typeof import.meta !== "undefined" && import.meta.env?.VITE_ADSENSE_CLIENT_ID) || "";
  return /^ca-pub-\d+$/.test(envClient) ? envClient : "";
}

/**
 * Google AdSense policy-compliant content ad unit.
 *
 * Rules enforced:
 *  1. Strictly labeled "Advertisement" (Google AdSense policy permits ONLY
 *     "Advertisement" or "Sponsored Links" — never custom partner labels).
 *  2. Never renders fake/empty placeholder boxes when AdSense is unconfigured
 *     or before a numeric adUnitId is assigned.
 *  3. Only mounted on high-value, long-form free educational pages (eBooks,
 *     779 Clinical Topics, Medical Dictionary, Instrument Atlas, Clinical Tools).
 *     Never mounted on /login, /cart, /checkout, 404, or paid lesson players.
 *  4. Respects visitor cookie choice ("essential" -> non-personalized ads).
 */
export default function AdSlot({ slot = "in-article", adUnitId = "" }) {
  const insRef = useRef(null);
  const pushedRef = useRef(false);

  const clientId = resolveAdsenseClient();
  const resolvedUnitId =
    adUnitId ||
    ((typeof import.meta !== "undefined" && import.meta.env?.VITE_ADSENSE_DEFAULT_SLOT) || "");

  const isReady = Boolean(clientId && /^\d+$/.test(String(resolvedUnitId).trim()));

  useEffect(() => {
    if (!isReady || pushedRef.current || typeof window === "undefined") return;
    try {
      const consent = localStorage.getItem(CONSENT_KEY);
      window.adsbygoogle = window.adsbygoogle || [];
      if (consent === "essential") {
        window.adsbygoogle.requestNonPersonalizedAds = 1;
      }
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ad blocker or script still initializing
    }
  }, [isReady]);

  if (!isReady) return null;

  return (
    <aside
      className="nu-ad-slot nu-no-print"
      data-ad-position={slot}
      aria-label="Advertisement"
      style={{ margin: "24px 0", textAlign: "center" }}
    >
      <div
        style={{
          fontSize: "0.68rem",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "#64748b",
          marginBottom: 6
        }}
      >
        Advertisement
      </div>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={clientId}
        data-ad-slot={String(resolvedUnitId).trim()}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
