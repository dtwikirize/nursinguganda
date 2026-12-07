import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Download, Lock, LogIn, UserPlus, X } from "lucide-react";
import { useApp } from "../context/AppContext";

/**
 * Global modal dialog shown whenever an unauthenticated visitor clicks to
 * download a textbook, past paper, template, or study PDF.
 */
export default function AuthDownloadModal() {
  const { authDownloadPrompt, closeAuthDownloadPrompt, user } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (user && authDownloadPrompt) {
      closeAuthDownloadPrompt();
    }
  }, [user, authDownloadPrompt, closeAuthDownloadPrompt]);

  useEffect(() => {
    if (!authDownloadPrompt) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeAuthDownloadPrompt();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authDownloadPrompt, closeAuthDownloadPrompt]);

  if (!authDownloadPrompt) return null;

  const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
  const itemLabel = authDownloadPrompt.label || "this study file";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nu-auth-dl-title"
      onClick={closeAuthDownloadPrompt}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(15, 23, 42, 0.58)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 430,
          background: "#ffffff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          boxShadow: "0 20px 50px rgba(15, 23, 42, 0.28)",
          padding: "24px 24px 22px"
        }}
      >
        <button
          type="button"
          onClick={closeAuthDownloadPrompt}
          aria-label="Close sign in dialog"
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            border: 0,
            background: "#f1f5f9",
            color: "#475569",
            width: 30,
            height: 30,
            borderRadius: 999,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer"
          }}
        >
          <X size={16} />
        </button>

        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "#f5f3ff",
            color: "#7c3aed",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12
          }}
        >
          <Lock size={20} />
        </div>

        <h2
          id="nu-auth-dl-title"
          style={{
            margin: "0 0 8px",
            fontSize: "1.22rem",
            color: "#0f172a",
            fontFamily: "var(--nu-font-serif)"
          }}
        >
          Sign in to download
        </h2>

        <p style={{ margin: "0 0 18px", fontSize: "0.92rem", color: "#475569", lineHeight: 1.55 }}>
          Create a free Nursing Uganda account or sign in to download{" "}
          <strong style={{ color: "#0f172a" }}>{itemLabel}</strong> and save your study progress across devices.
        </p>

        <div style={{ display: "grid", gap: 10 }}>
          <button
            type="button"
            className="nu-btn nu-btn-primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => {
              closeAuthDownloadPrompt();
              navigate(`/login?redirect=${redirectTarget}`);
            }}
          >
            <LogIn size={16} /> Sign In to Download
          </button>

          <button
            type="button"
            className="nu-btn nu-btn-outline"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => {
              closeAuthDownloadPrompt();
              navigate(`/login?mode=signup&redirect=${redirectTarget}`);
            }}
          >
            <UserPlus size={16} /> Create Free Account
          </button>
        </div>

        <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", color: "#64748b", justifyContent: "center" }}>
          <Download size={13} /> Free instant access once signed in
        </div>
      </div>
    </div>
  );
}
