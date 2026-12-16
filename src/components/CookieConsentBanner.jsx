import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

export const COOKIE_CONSENT_KEY = "nu_cookie_consent_v1";

export function openCookiePreferences() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nu-open-cookie-prefs"));
  }
}

function applyAdPersonalizationPref(choice) {
  if (typeof window === "undefined") return;
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = choice === "essential" ? 1 : 0;
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (saved === "all" || saved === "essential") {
        applyAdPersonalizationPref(saved);
      } else {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    const onOpen = () => setVisible(true);
    window.addEventListener("nu-open-cookie-prefs", onOpen);
    return () => window.removeEventListener("nu-open-cookie-prefs", onOpen);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    document.body.classList.toggle("nu-cookie-open", visible);
    return () => document.body.classList.remove("nu-cookie-open");
  }, [visible]);

  const saveChoice = (choice) => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch {}
    applyAdPersonalizationPref(choice);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="nu-cookie-banner nu-no-print"
      role="region"
      aria-label="Cookie and privacy consent"
    >
      <div className="nu-cookie-copy">
        <span className="nu-cookie-icon" aria-hidden="true">
          <ShieldCheck size={17} />
        </span>
        <p>
          We use essential cookies for student sign-in and progress, plus optional advertising cookies (Google AdSense on free hubs only) to keep 87 eBooks and 779 clinical topics free.{" "}
          <Link to="/privacy-policy">Privacy &amp; Cookies Policy</Link>.
        </p>
      </div>
      <div className="nu-cookie-actions">
        <button
          type="button"
          className="nu-cookie-btn nu-cookie-btn--alt"
          onClick={() => saveChoice("essential")}
        >
          Essential Only
        </button>
        <button
          type="button"
          className="nu-cookie-btn nu-cookie-btn--primary"
          onClick={() => saveChoice("all")}
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
