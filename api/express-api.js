const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  escapeHtml,
  buildWelcomeVerificationEmail,
  buildSecurityAlertEmail,
  buildPaymentReceiptEmail,
  buildWeeklyDigestEmail,
  buildQuizResultEmail,
  buildCertificateEmail,
  buildCourseStallEmail,
  buildSiteInactivityEmail,
  buildMonthlyNewsletterEmail
} = require("./email-templates");
const {
  getMonthlyNewsletterForDate,
  getTwelveMonthSchedule
} = require("./monthly-newsletters");

let cron = null;
try {
  cron = require("node-cron");
} catch {
  cron = null;
}

const DAILY_TOTAL_EMAIL_LIMIT = 90;  // Safe ceiling under Hostinger 100/day limit (10-email buffer for OTP/security)
const DAILY_DIGEST_LIMIT = 50;       // Max 50 digest emails per day
const DAILY_RETENTION_LIMIT = 15;    // Max 15 automated 10/20/30-day lifecycle nudges per day
const DAILY_MONTHLY_LIMIT = 25;      // Max 25 monthly newsletters per day (spread safely under Hostinger cap)

function getAdminEmail() {
  return String(process.env.ADMIN_EMAIL || "twikirizederick@gmail.com").trim().toLowerCase();
}

let mysql = null;
try {
  mysql = require("mysql2/promise");
} catch {
  mysql = null;
}

let nodemailer = null;
try {
  nodemailer = require("nodemailer");
} catch {
  nodemailer = null;
}

const COOKIE_NAME = "nu_session";

/**
 * Bump when the privacy notice or terms change materially. Stored per user at
 * signup so we can demonstrate what each person agreed to (GDPR Art.7(1)), and
 * so a future change can re-prompt rather than silently assume continued
 * consent.
 */
const POLICY_VERSION = "2026-11-28";
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString("hex");
let _warnedSecret = false;

const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "abc12345",
  "nursing123",
  "uganda123",
  "welcome1",
  "admin123"
]);

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    programme VARCHAR(120) DEFAULT 'certificate-in-nursing',
    email_verified TINYINT(1) NOT NULL DEFAULT 0,
    auth_provider VARCHAR(32) NOT NULL DEFAULT 'password',
    google_sub VARCHAR(128) NULL,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    last_login_at DATETIME NULL,
    last_login_ip VARCHAR(64) NULL,
    age_confirmed_18 TINYINT(1) NOT NULL DEFAULT 0,
    marketing_opt_in TINYINT(1) NOT NULL DEFAULT 0,
    marketing_opt_in_at DATETIME NULL,
    consent_accepted_at DATETIME NULL,
    consent_version VARCHAR(16) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS email_verifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    email VARCHAR(190) NOT NULL,
    code_hash VARCHAR(128) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ev_user (user_id, expires_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS security_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    email VARCHAR(190) DEFAULT '',
    event_type VARCHAR(64) NOT NULL,
    severity VARCHAR(16) NOT NULL DEFAULT 'info',
    ip_address VARCHAR(64) DEFAULT '',
    user_agent VARCHAR(255) DEFAULT '',
    details TEXT,
    alert_sent TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sec_user (user_id, created_at),
    INDEX idx_sec_type (event_type, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    paypal_order_id VARCHAR(120) NOT NULL UNIQUE,
    payer_email VARCHAR(190) DEFAULT '',
    amount_usd DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    items_json TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS enrollments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    course_slug VARCHAR(160) NOT NULL,
    order_id INT NULL,
    access_type VARCHAR(32) NOT NULL DEFAULT 'free',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_course (user_id, course_slug),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS course_progress (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    course_slug VARCHAR(160) NOT NULL,
    lesson_slug VARCHAR(180) NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 1,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_lesson (user_id, course_slug, lesson_slug),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS course_qa (
    id INT AUTO_INCREMENT PRIMARY KEY,
    course_slug VARCHAR(160) NOT NULL,
    user_id INT NOT NULL,
    user_name VARCHAR(120) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_qa_course (course_slug, created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS ebook_downloads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ebook_slug VARCHAR(160) NOT NULL,
    email VARCHAR(190) DEFAULT 'guest',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS email_subscribers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    name VARCHAR(120) DEFAULT '',
    source VARCHAR(64) DEFAULT 'signup',
    topic_preference VARCHAR(120) DEFAULT 'all',
    subscribed TINYINT(1) NOT NULL DEFAULT 1,
    last_digest_sent_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sub_active (subscribed, last_digest_sent_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS email_send_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sent_date DATE NOT NULL,
    category VARCHAR(32) NOT NULL,
    recipient VARCHAR(190) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'sent',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_esl_date_cat (sent_date, category)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS digest_campaigns (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subject VARCHAR(255) NOT NULL,
    topic_title VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    highlights_json TEXT NOT NULL,
    cta_url VARCHAR(255) NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS page_visits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    path VARCHAR(255) NOT NULL,
    referrer VARCHAR(255) DEFAULT '',
    visitor_hash VARCHAR(64) NOT NULL,
    device_type VARCHAR(24) DEFAULT 'desktop',
    visit_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pv_date (visit_date),
    INDEX idx_pv_path (path)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    quiz_type VARCHAR(32) NOT NULL DEFAULT 'topic_free',
    quiz_slug VARCHAR(140) NOT NULL,
    quiz_title VARCHAR(255) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    total_questions INT NOT NULL DEFAULT 0,
    percent INT NOT NULL DEFAULT 0,
    passed TINYINT(1) NOT NULL DEFAULT 0,
    attempt_number INT NOT NULL DEFAULT 1,
    breakdown_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_qa_user_slug (user_id, quiz_type, quiz_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS course_certificates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    course_slug VARCHAR(120) NOT NULL,
    course_title VARCHAR(255) NOT NULL,
    programme_label VARCHAR(120) DEFAULT '',
    score INT NOT NULL DEFAULT 0,
    total_questions INT NOT NULL DEFAULT 30,
    percent INT NOT NULL DEFAULT 0,
    attempt_number INT NOT NULL DEFAULT 1,
    certificate_code VARCHAR(40) NOT NULL UNIQUE,
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_course_cert (user_id, course_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS user_lifecycle_nudges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    nudge_kind VARCHAR(24) NOT NULL,
    milestone_days INT NOT NULL,
    target_key VARCHAR(160) NOT NULL,
    recipient VARCHAR(190) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    activity_anchor DATETIME NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_uln_user (user_id, nudge_kind, milestone_days, sent_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];

const USER_MIGRATION_COLUMNS = [
  ["email_verified", "TINYINT(1) NOT NULL DEFAULT 0"],
  ["auth_provider", "VARCHAR(32) NOT NULL DEFAULT 'password'"],
  ["google_sub", "VARCHAR(128) NULL"],
  ["failed_login_attempts", "INT NOT NULL DEFAULT 0"],
  ["locked_until", "DATETIME NULL"],
  ["last_login_at", "DATETIME NULL"],
  ["last_login_ip", "VARCHAR(64) NULL"],
  ["last_active_at", "DATETIME NULL"],
  ["age_confirmed_18", "TINYINT(1) NOT NULL DEFAULT 0"],
  ["marketing_opt_in", "TINYINT(1) NOT NULL DEFAULT 0"],
  ["marketing_opt_in_at", "DATETIME NULL"],
  ["consent_accepted_at", "DATETIME NULL"],
  ["consent_version", "VARCHAR(16) NULL"]
];

const SUBSCRIBER_MIGRATION_COLUMNS = [
  ["last_monthly_sent_ym", "VARCHAR(16) NULL"]
];

const PAGE_VISIT_MIGRATION_COLUMNS = [
  ["country", "VARCHAR(8) NOT NULL DEFAULT ''"],
  ["duration_sec", "INT NOT NULL DEFAULT 0"]
];

let _pool = null;
let _schemaReady = false;
let _catalogCache = null;

function getCatalogPrices() {
  if (_catalogCache) return _catalogCache;
  try {
    const candidates = [
      path.join(__dirname, "..", "assets", "data", "catalog.json"),
      path.join(process.cwd(), "assets", "data", "catalog.json")
    ];
    const p = candidates.find((cand) => fs.existsSync(cand));
    if (!p) return null;
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!Array.isArray(raw.courses)) return null;

    const courseMap = new Map();
    const progCourses = new Map();
    for (const c of raw.courses) {
      const slug = String(c.slug || "").trim();
      if (!slug) continue;
      const priceUsd = Number(c.priceUsd || 0);
      const isFree = Boolean(c.isFree) || priceUsd <= 0;
      courseMap.set(slug, {
        slug,
        title: String(c.title || slug),
        thumbnail: String(c.thumbnail || ""),
        lessonCount: Number(c.lessonCount || 10),
        priceUsd: isFree ? 0 : priceUsd,
        isFree,
        courseSlugs: [slug]
      });
      const progId = String(c.programmeId || "").trim();
      if (progId) {
        if (!progCourses.has(progId)) progCourses.set(progId, []);
        progCourses.get(progId).push(slug);
      }
    }

    const bundleMap = new Map();
    const allFullSlugs = [];
    for (const prog of raw.programmes || []) {
      const progId = String(prog.id || "").trim();
      if (!progId) continue;
      const slug = `bundle-${progId}`;
      const fullSlug = `full-${progId}`;
      const unitSlugs = progCourses.get(progId) || [];
      const unlocked = Array.from(new Set([slug, fullSlug, "unmeb-mock-pass", ...unitSlugs]));
      const priceUsd = Number(prog.bundlePriceUsd || 24.99);
      bundleMap.set(slug, {
        slug,
        title: `${prog.label || progId} Full Programme Bundle`,
        priceUsd,
        isFree: false,
        courseSlugs: unlocked
      });
      bundleMap.set(fullSlug, {
        slug: fullSlug,
        title: `${prog.label || progId} — Complete Full Curriculum`,
        priceUsd,
        isFree: false,
        courseSlugs: unlocked
      });
      allFullSlugs.push(slug, fullSlug);
    }

    // Standard platform exam pass item (50% cut) + Full Platform All-Access Pass
    bundleMap.set("unmeb-mock-pass", {
      slug: "unmeb-mock-pass",
      title: "UNMEB / UHPAB Full Past Papers & Mock Exam Pass (109+ Papers)",
      priceUsd: 4.99,
      isFree: false,
      courseSlugs: ["unmeb-mock-pass"]
    });

    bundleMap.set("all-access-pass", {
      slug: "all-access-pass",
      title: "Full Platform All-Access Pass (All 83 Courses + 109 UNMEB Papers)",
      priceUsd: 34.99,
      isFree: false,
      courseSlugs: ["all-access-pass", "unmeb-mock-pass", ...allFullSlugs, ...Array.from(courseMap.keys())]
    });

    _catalogCache = { courseMap, bundleMap };
    return _catalogCache;
  } catch {
    return null;
  }
}

function dbConfig() {
  const host = process.env.DB_HOST || process.env.MYSQL_HOST || "127.0.0.1";
  const database = process.env.DB_NAME || process.env.MYSQL_DATABASE || "";
  const user = process.env.DB_USER || process.env.MYSQL_USER || "";
  const password = process.env.DB_PASSWORD || process.env.DB_PASS || process.env.MYSQL_PASSWORD || "";
  const port = Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306);
  return { host, database, user, password, port };
}

async function getPool() {
  if (!mysql) return null;
  const cfg = dbConfig();
  if (!cfg.database || !cfg.user) return null;

  if (!_pool) {
    const poolOpts = {
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10
    };
    if (cfg.host === "localhost") {
      const sock = [
        process.env.DB_SOCKET,
        "/var/lib/mysql/mysql.sock",
        "/run/mysqld/mysqld.sock",
        "/tmp/mysql.sock"
      ].find((p) => p && fs.existsSync(p));
      if (sock) {
        poolOpts.socketPath = sock;
        delete poolOpts.host;
        delete poolOpts.port;
      }
    }
    _pool = mysql.createPool(poolOpts);
  }

  if (!_schemaReady) {
    for (const stmt of SCHEMA_SQL) {
      await _pool.query(stmt);
    }
    // Idempotently add new security columns to existing users table
    const [cols] = await _pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'",
      [cfg.database]
    );
    const existingCols = new Set(cols.map((c) => c.COLUMN_NAME));
    for (const [colName, colDef] of USER_MIGRATION_COLUMNS) {
      if (!existingCols.has(colName)) {
        await _pool.query(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`);
      }
    }
    const [subCols] = await _pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'email_subscribers'",
      [cfg.database]
    );
    const existingSubCols = new Set(subCols.map((c) => c.COLUMN_NAME));
    for (const [colName, colDef] of SUBSCRIBER_MIGRATION_COLUMNS) {
      if (!existingSubCols.has(colName)) {
        await _pool.query(`ALTER TABLE email_subscribers ADD COLUMN ${colName} ${colDef}`);
      }
    }
    const [pvCols] = await _pool.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'page_visits'"
    );
    const existingPvCols = new Set(pvCols.map((c) => c.COLUMN_NAME));
    for (const [colName, colDef] of PAGE_VISIT_MIGRATION_COLUMNS) {
      if (!existingPvCols.has(colName)) {
        await _pool.query(`ALTER TABLE page_visits ADD COLUMN ${colName} ${colDef}`);
      }
    }
    _schemaReady = true;
  }
  return _pool;
}

function sessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 24) {
    return process.env.SESSION_SECRET;
  }
  if (!_warnedSecret) {
    _warnedSecret = true;
    console.warn("[Security] SESSION_SECRET is missing or <24 chars; using ephemeral CSPRNG secret.");
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, origHex] = String(stored || "").split(":");
  if (!salt || !origHex) return false;
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const orig = Buffer.from(origHex, "hex");
  return derived.length === orig.length && crypto.timingSafeEqual(derived, orig);
}

function hashOtp(code) {
  return crypto.createHmac("sha256", sessionSecret()).update(String(code)).digest("hex");
}

function signToken(payloadObj) {
  const json = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", sessionSecret()).update(json).digest("base64url");
  return `${json}.${sig}`;
}

function verifyToken(token) {
  const [json, sig] = String(token || "").split(".");
  if (!json || !sig) return null;
  const expected = crypto.createHmac("sha256", sessionSecret()).update(json).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(json, "base64url").toString("utf8"));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function signUnsubscribeToken(email) {
  const clean = normalizeEmail(email);
  if (!clean) return "";
  return crypto.createHmac("sha256", sessionSecret()).update(`unsub:${clean}`).digest("base64url").slice(0, 32);
}

function verifyUnsubscribeToken(email, token) {
  const expected = signUnsubscribeToken(email);
  const provided = String(token || "").trim();
  if (!expected || !provided || provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

function buildSignedUnsubscribeUrl(email) {
  const clean = normalizeEmail(email);
  if (!clean) return "https://nursinguganda.com/";
  const token = signUnsubscribeToken(clean);
  return `https://nursinguganda.com/api/unsubscribe?email=${encodeURIComponent(clean)}&token=${encodeURIComponent(token)}`;
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const map = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    try {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      // ignore malformed cookie encoding
    }
  }
  return map;
}

function isRequestHttps(req) {
  return Boolean(
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production"
  );
}

function setSessionCookie(req, res, userId) {
  const token = signToken({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 });
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 14}`,
    ...(isRequestHttps(req) ? ["Secure"] : [])
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearSessionCookie(req, res) {
  const attrs = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    ...(isRequestHttps(req) ? ["Secure"] : [])
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function getSessionUserId(req) {
  const cookies = parseCookies(req);
  const data = verifyToken(cookies[COOKIE_NAME]);
  return data?.uid ? Number(data.uid) : null;
}

function initialsOf(name) {
  const parts = String(name || "NU").trim().split(/\s+/);
  return ((parts[0]?.[0] || "N") + (parts[1]?.[0] || "")).toUpperCase();
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || "unknown").slice(0, 64);
}

function normalizeEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (clean.length > 190 || !/^[^\s<>"'`\\@]+@[^\s<>"'`\\@]+\.[^\s<>"'`\\@]{2,}$/.test(clean)) return "";
  return clean;
}

function validatePasswordStrength(password) {
  const pw = String(password || "");
  if (pw.length < 8) return "Password must be at least 8 characters long.";
  if (pw.length > 128) return "Password must be 128 characters or fewer.";
  if (!/[a-zA-Z]/.test(pw) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) {
    return "Password must include at least one letter and one number or symbol.";
  }
  if (COMMON_PASSWORDS.has(pw.toLowerCase())) {
    return "That password is too common. Please choose a stronger password.";
  }
  return null;
}

function isValidSlug(slug) {
  return /^[a-z0-9-]{2,160}$/i.test(String(slug || ""));
}

function sanitizeText(str, maxLen = 255) {
  return String(str || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

// ── Mailer & Security Alerts ────────────────────────────────────────────────
let _transporter = null;
function getMailer() {
  if (_transporter) return _transporter;
  if (!nodemailer) return null;
  const host = process.env.SMTP_HOST || "";
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  if (!host || !user || !pass) return null;

  _transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") !== "false",
    auth: { user, pass }
  });
  return _transporter;
}

async function sendSecurityEmail({ to, subject, html, text, fromName = "Nursing Uganda" }) {
  const mailer = getMailer();
  if (!mailer || !to) {
    console.info(`[Mail Preview -> ${to || "admin"}] ${subject}`);
    return false;
  }
  try {
    const from = process.env.SMTP_FROM || `"${fromName}" <${process.env.SMTP_USER}>`;
    await mailer.sendMail({ from, to, subject, text, html });
    return true;
  } catch (err) {
    console.error("[Mail Error]", err?.message || err);
    return false;
  }
}

async function getTodayEmailCounts(pool) {
  if (!pool) return { totalToday: 0, digestToday: 0, retentionToday: 0, monthlyToday: 0 };
  const [rows] = await pool.query(
    "SELECT category, COUNT(*) AS cnt FROM email_send_log WHERE sent_date = CURDATE() AND status = 'sent' GROUP BY category"
  );
  let totalToday = 0;
  let digestToday = 0;
  let retentionToday = 0;
  let monthlyToday = 0;
  for (const r of rows) {
    const cnt = Number(r.cnt || 0);
    totalToday += cnt;
    if (r.category === "digest") digestToday += cnt;
    if (r.category === "retention") retentionToday += cnt;
    if (r.category === "monthly") monthlyToday += cnt;
  }
  return { totalToday, digestToday, retentionToday, monthlyToday };
}

async function sendBrandedEmail(pool, { to, subject, html, text, category = "transactional" }) {
  if (!to) return false;
  if (pool) {
    const { totalToday, digestToday, retentionToday, monthlyToday } = await getTodayEmailCounts(pool);
    if (totalToday >= DAILY_TOTAL_EMAIL_LIMIT) {
      console.warn(`[Mail Quota] Daily total cap (${DAILY_TOTAL_EMAIL_LIMIT}) reached; skipping ${category} to ${to}`);
      return false;
    }
    if (category === "digest" && digestToday >= DAILY_DIGEST_LIMIT) {
      console.warn(`[Mail Quota] Daily digest cap (${DAILY_DIGEST_LIMIT}) reached.`);
      return false;
    }
    if (category === "retention" && retentionToday >= DAILY_RETENTION_LIMIT) {
      console.warn(`[Mail Quota] Daily retention cap (${DAILY_RETENTION_LIMIT}) reached.`);
      return false;
    }
    if (category === "monthly" && monthlyToday >= DAILY_MONTHLY_LIMIT) {
      console.warn(`[Mail Quota] Daily monthly newsletter cap (${DAILY_MONTHLY_LIMIT}) reached.`);
      return false;
    }
  }

  const fromName = category === "security" ? "Nursing Uganda Security" : "Nursing Uganda";
  const sent = await sendSecurityEmail({ to, subject, html, text, fromName });
  if (pool) {
    try {
      await pool.query(
        "INSERT INTO email_send_log (sent_date, category, recipient, subject, status) VALUES (CURDATE(), ?, ?, ?, ?)",
        [category, sanitizeText(to, 190), sanitizeText(subject, 250), sent ? "sent" : "skipped"]
      );
    } catch {
      // non-fatal
    }
  }
  return sent;
}

async function upsertSubscriber(pool, { email, name = "", source = "signup", topicPreference = "all" }) {
  const cleanEmail = normalizeEmail(email);
  if (!pool || !cleanEmail) return;
  try {
    await pool.query(
      `INSERT INTO email_subscribers (email, name, source, topic_preference, subscribed)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE name = IF(VALUES(name) != '', VALUES(name), name)`,
      [cleanEmail, sanitizeText(name, 120), sanitizeText(source, 64), sanitizeText(topicPreference, 120)]
    );
  } catch {
    // non-fatal
  }
}

async function runDailyDigestBatch(pool, campaignOverride = null) {
  if (!pool) return { sent: 0, skipped: 0, reason: "no_db" };
  const { totalToday, digestToday } = await getTodayEmailCounts(pool);
  const remaining = Math.max(0, Math.min(DAILY_DIGEST_LIMIT - digestToday, DAILY_TOTAL_EMAIL_LIMIT - totalToday));
  if (remaining <= 0) {
    return { sent: 0, skipped: 0, remainingDigestQuota: 0, reason: "daily_limit_reached" };
  }

  let campaign = campaignOverride;
  if (!campaign) {
    const [cRows] = await pool.query("SELECT * FROM digest_campaigns WHERE active = 1 ORDER BY id DESC LIMIT 1");
    campaign = cRows[0];
  }
  if (!campaign) {
    // Seed default weekly UNMEB Nursing & Midwifery Agenda
    const defaultHighlights = [
      "Anatomy & Physiology High-Yield Revision Notes (UNMEB Paper I)",
      "Uganda MoH Clinical Guidelines 2023 — Essential Drug Dosages",
      "Free Referenced Study eBooks — Download Offline PDFs"
    ];
    const [ins] = await pool.query(
      "INSERT INTO digest_campaigns (subject, topic_title, summary, highlights_json, cta_url, active) VALUES (?, ?, ?, ?, ?, 1)",
      [
        "Nursing Uganda Weekly Digest: UNMEB High-Yield Clinical Agenda",
        "This Week's Nursing & Midwifery Study Agenda",
        "Stay exam-ready with our curated weekly clinical topic, Uganda MoH guideline updates, and free referenced study eBooks.",
        JSON.stringify(defaultHighlights),
        "https://nursinguganda.com/courses"
      ]
    );
    campaign = {
      id: ins.insertId,
      subject: "Nursing Uganda Weekly Digest: UNMEB High-Yield Clinical Agenda",
      topic_title: "This Week's Nursing & Midwifery Study Agenda",
      summary: "Stay exam-ready with our curated weekly clinical topic, Uganda MoH guideline updates, and free referenced study eBooks.",
      highlights_json: JSON.stringify(defaultHighlights),
      cta_url: "https://nursinguganda.com/courses"
    };
  }

  let highlights = [];
  try {
    highlights = JSON.parse(campaign.highlights_json || "[]");
  } catch {
    highlights = [];
  }

  const [subs] = await pool.query(
    `SELECT id, email, name FROM email_subscribers
     WHERE subscribed = 1
       AND (last_digest_sent_at IS NULL OR last_digest_sent_at < DATE_SUB(NOW(), INTERVAL 6 DAY))
     ORDER BY last_digest_sent_at ASC
     LIMIT ?`,
    [remaining]
  );

  let sent = 0;
  let skipped = 0;
  for (const sub of subs) {
    const mail = buildWeeklyDigestEmail({
      name: sub.name,
      email: sub.email,
      unsubscribeUrl: buildSignedUnsubscribeUrl(sub.email),
      subject: campaign.subject,
      topicTitle: campaign.topic_title,
      summary: campaign.summary,
      highlights,
      ctaUrl: campaign.cta_url
    });
    const ok = await sendBrandedEmail(pool, {
      to: sub.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      category: "digest"
    });
    if (ok) {
      sent += 1;
      await pool.query("UPDATE email_subscribers SET last_digest_sent_at = NOW() WHERE id = ?", [sub.id]);
    } else {
      skipped += 1;
    }
  }

  const after = await getTodayEmailCounts(pool);
  return {
    sent,
    skipped,
    remainingDigestQuota: Math.max(0, DAILY_DIGEST_LIMIT - after.digestToday),
    digestToday: after.digestToday,
    totalToday: after.totalToday
  };
}

async function touchUserActivity(pool, userId) {
  if (!pool || !userId) return;
  try {
    await pool.query(
      "UPDATE users SET last_active_at = NOW() WHERE id = ? AND (last_active_at IS NULL OR last_active_at < DATE_SUB(NOW(), INTERVAL 15 MINUTE))",
      [userId]
    );
  } catch {
    // non-fatal
  }
}

function resolveRetentionMilestone(daysIdle) {
  const d = Number(daysIdle || 0);
  if (d >= 30) return 30;
  if (d >= 20) return 20;
  if (d >= 10) return 10;
  return 0;
}

async function runDailyRetentionBatch(pool) {
  if (!pool) return { sent: 0, courseStallSent: 0, siteInactiveSent: 0, skipped: 0, reason: "no_db" };
  const { totalToday, retentionToday } = await getTodayEmailCounts(pool);
  const remaining = Math.max(0, Math.min(DAILY_RETENTION_LIMIT - retentionToday, DAILY_TOTAL_EMAIL_LIMIT - totalToday));
  if (remaining <= 0) {
    return { sent: 0, courseStallSent: 0, siteInactiveSent: 0, skipped: 0, remainingRetentionQuota: 0, reason: "daily_limit_reached" };
  }

  const catalog = getCatalogPrices();
  const emailedUsers = new Set();
  let sent = 0;
  let courseStallSent = 0;
  let siteInactiveSent = 0;
  let skipped = 0;

  // 1) Enrolled learners who have NOT completed a course after 10 / 20 / 30+ days
  const [stalledCourses] = await pool.query(
    `SELECT e.user_id, e.course_slug, e.created_at AS enrolled_at,
            u.name, u.email,
            MAX(cp.updated_at) AS last_lesson_at,
            SUM(CASE WHEN cp.completed = 1 THEN 1 ELSE 0 END) AS completed_count
     FROM enrollments e
     INNER JOIN users u ON u.id = e.user_id
     LEFT JOIN email_subscribers es ON es.email = u.email
     LEFT JOIN course_progress cp ON cp.user_id = e.user_id AND cp.course_slug = e.course_slug
     LEFT JOIN course_certificates cc ON cc.user_id = e.user_id AND cc.course_slug = e.course_slug
     WHERE u.email_verified = 1
       AND COALESCE(es.subscribed, 1) = 1
       AND cc.id IS NULL
       AND e.course_slug NOT IN ('unmeb-mock-pass', 'all-access-pass')
       AND e.course_slug NOT LIKE 'bundle-%'
     GROUP BY e.user_id, e.course_slug, e.created_at, u.name, u.email
     HAVING COALESCE(MAX(cp.updated_at), e.created_at) <= DATE_SUB(NOW(), INTERVAL 10 DAY)
     ORDER BY COALESCE(MAX(cp.updated_at), e.created_at) ASC
     LIMIT 120`
  );

  for (const row of stalledCourses) {
    if (sent >= remaining) break;
    if (emailedUsers.has(row.user_id)) continue;

    const course = catalog?.courseMap?.get(row.course_slug);
    if (!course) continue;
    const totalLessons = Math.max(1, Number(course.lessonCount || 10));
    const completedCount = Number(row.completed_count || 0);
    if (completedCount >= totalLessons) continue;

    const anchorDate = new Date(row.last_lesson_at || row.enrolled_at || Date.now());
    const daysIdle = Math.max(10, Math.floor((Date.now() - anchorDate.getTime()) / 86400000));
    const milestoneDays = resolveRetentionMilestone(daysIdle);
    if (!milestoneDays) continue;

    const [already] = await pool.query(
      `SELECT id FROM user_lifecycle_nudges
       WHERE user_id = ? AND nudge_kind = 'course_stall' AND milestone_days = ? AND target_key = ? AND sent_at >= ?
       LIMIT 1`,
      [row.user_id, milestoneDays, row.course_slug, anchorDate]
    );
    if (already.length > 0) continue;

    const pct = Math.min(99, Math.round((completedCount / totalLessons) * 100));
    const mail = buildCourseStallEmail({
      name: row.name,
      email: row.email,
      courseTitle: course.title,
      courseSlug: row.course_slug,
      courseThumb: course.thumbnail || "",
      pct,
      completedCount,
      totalLessons,
      daysIdle,
      milestoneDays,
      unsubscribeUrl: buildSignedUnsubscribeUrl(row.email)
    });

    const ok = await sendBrandedEmail(pool, {
      to: row.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      category: "retention"
    });
    if (ok) {
      sent += 1;
      courseStallSent += 1;
      emailedUsers.add(row.user_id);
      await pool.query(
        "INSERT INTO user_lifecycle_nudges (user_id, nudge_kind, milestone_days, target_key, recipient, subject, activity_anchor) VALUES (?, 'course_stall', ?, ?, ?, ?, ?)",
        [row.user_id, milestoneDays, row.course_slug, row.email, sanitizeText(mail.subject, 250), anchorDate]
      );
    } else {
      skipped += 1;
    }
  }

  // 2) Registered learners inactive from the site for 10 / 20 / 30+ days
  if (sent < remaining) {
    const [idleUsers] = await pool.query(
      `SELECT u.id, u.name, u.email, COALESCE(u.last_active_at, u.last_login_at, u.created_at) AS last_seen
       FROM users u
       LEFT JOIN email_subscribers es ON es.email = u.email
       WHERE u.email_verified = 1
         AND COALESCE(es.subscribed, 1) = 1
         AND COALESCE(u.last_active_at, u.last_login_at, u.created_at) <= DATE_SUB(NOW(), INTERVAL 10 DAY)
       ORDER BY COALESCE(u.last_active_at, u.last_login_at, u.created_at) ASC
       LIMIT 120`
    );

    for (const u of idleUsers) {
      if (sent >= remaining) break;
      if (emailedUsers.has(u.id)) continue;

      const anchorDate = new Date(u.last_seen || Date.now());
      const daysIdle = Math.max(10, Math.floor((Date.now() - anchorDate.getTime()) / 86400000));
      const milestoneDays = resolveRetentionMilestone(daysIdle);
      if (!milestoneDays) continue;

      const [already] = await pool.query(
        `SELECT id FROM user_lifecycle_nudges
         WHERE user_id = ? AND nudge_kind = 'site_inactive' AND milestone_days = ? AND sent_at >= ?
         LIMIT 1`,
        [u.id, milestoneDays, anchorDate]
      );
      if (already.length > 0) continue;

      const mail = buildSiteInactivityEmail({
        name: u.name,
        email: u.email,
        daysIdle,
        milestoneDays,
        unsubscribeUrl: buildSignedUnsubscribeUrl(u.email)
      });

      const ok = await sendBrandedEmail(pool, {
        to: u.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        category: "retention"
      });
      if (ok) {
        sent += 1;
        siteInactiveSent += 1;
        emailedUsers.add(u.id);
        await pool.query(
          "INSERT INTO user_lifecycle_nudges (user_id, nudge_kind, milestone_days, target_key, recipient, subject, activity_anchor) VALUES (?, 'site_inactive', ?, 'site', ?, ?, ?)",
          [u.id, milestoneDays, u.email, sanitizeText(mail.subject, 250), anchorDate]
        );
      } else {
        skipped += 1;
      }
    }
  }

  const after = await getTodayEmailCounts(pool);
  return {
    sent,
    courseStallSent,
    siteInactiveSent,
    skipped,
    remainingRetentionQuota: Math.max(0, DAILY_RETENTION_LIMIT - after.retentionToday),
    retentionToday: after.retentionToday,
    totalToday: after.totalToday
  };
}

async function runMonthlyNewsletterBatch(pool, customMonth = null) {
  if (!pool) return { sent: 0, skipped: 0, reason: "no_db" };
  const nl = getMonthlyNewsletterForDate(new Date(), customMonth);
  const { totalToday, monthlyToday } = await getTodayEmailCounts(pool);
  const remaining = Math.max(0, Math.min(DAILY_MONTHLY_LIMIT - monthlyToday, DAILY_TOTAL_EMAIL_LIMIT - totalToday));
  if (remaining <= 0) {
    return {
      sent: 0,
      skipped: 0,
      yearMonth: nl.yearMonth,
      seasonLabel: nl.seasonLabel,
      remainingMonthlyQuota: 0,
      reason: "daily_limit_reached"
    };
  }

  const [subs] = await pool.query(
    `SELECT id, email, name FROM email_subscribers
     WHERE subscribed = 1
       AND (last_monthly_sent_ym IS NULL OR last_monthly_sent_ym != ?)
     ORDER BY COALESCE(last_monthly_sent_ym, '0000-00') ASC, id ASC
     LIMIT ?`,
    [nl.yearMonth, remaining]
  );

  let sent = 0;
  let skipped = 0;
  for (const sub of subs) {
    const mail = buildMonthlyNewsletterEmail({
      name: sub.name || "Colleague",
      newsletter: nl,
      unsubscribeUrl: buildSignedUnsubscribeUrl(sub.email)
    });
    const ok = await sendBrandedEmail(pool, {
      to: sub.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      category: "monthly"
    });
    if (ok) {
      sent += 1;
      await pool.query("UPDATE email_subscribers SET last_monthly_sent_ym = ? WHERE id = ?", [nl.yearMonth, sub.id]);
    } else {
      skipped += 1;
    }
  }

  const after = await getTodayEmailCounts(pool);
  return {
    sent,
    skipped,
    yearMonth: nl.yearMonth,
    seasonLabel: nl.seasonLabel,
    remainingMonthlyQuota: Math.max(0, DAILY_MONTHLY_LIMIT - after.monthlyToday),
    monthlyToday: after.monthlyToday,
    totalToday: after.totalToday
  };
}

async function recordSecurityEvent(pool, req, { userId = null, email = "", eventType, severity = "info", details = "", notifyUser = false, notifyAdmin = false }) {
  const ip = getClientIp(req);
  const ua = sanitizeText(req.headers["user-agent"] || "", 240);
  let alertSent = 0;

  if (notifyUser && email) {
    const mail = buildSecurityAlertEmail({ eventType, details, ipAddress: ip });
    const sent = await sendBrandedEmail(pool, { to: email, ...mail, category: "security" });
    if (sent) alertSent = 1;
  }

  const adminEmail = process.env.SECURITY_ALERT_EMAIL || getAdminEmail() || process.env.SMTP_USER || "";
  if (notifyAdmin && adminEmail) {
    const mail = buildSecurityAlertEmail({
      eventType: `ADMIN_${eventType}`,
      details: `User: ${email || "N/A"} — ${details}`,
      ipAddress: ip
    });
    const sent = await sendBrandedEmail(pool, { to: adminEmail, ...mail, category: "security" });
    if (sent) alertSent = 1;
  }

  if (pool) {
    try {
      await pool.query(
        "INSERT INTO security_events (user_id, email, event_type, severity, ip_address, user_agent, details, alert_sent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [userId, sanitizeText(email, 190), eventType, severity, ip, ua, sanitizeText(details, 500), alertSent]
      );
    } catch {
      // non-fatal logging failure
    }
  }
}

async function issueEmailVerification(pool, req, user) {
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(code);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await pool.query("DELETE FROM email_verifications WHERE user_id = ?", [user.id]);
  await pool.query(
    "INSERT INTO email_verifications (user_id, email, code_hash, expires_at) VALUES (?, ?, ?, ?)",
    [user.id, user.email, codeHash, expiresAt]
  );

  const mail = buildWelcomeVerificationEmail({ name: user.name, code, authProvider: "password" });
  const sent = await sendBrandedEmail(pool, { to: user.email, ...mail, category: "transactional" });

  await recordSecurityEvent(pool, req, {
    userId: user.id,
    email: user.email,
    eventType: "VERIFICATION_SENT",
    severity: "info",
    details: sent ? "Branded verification email sent via SMTP" : "Verification code generated (SMTP not configured)"
  });

  return sent;
}

async function fetchUserSessionState(pool, user) {
  const [enRows] = await pool.query("SELECT course_slug FROM enrollments WHERE user_id = ?", [user.id]);
  const [prRows] = await pool.query("SELECT course_slug, lesson_slug FROM course_progress WHERE user_id = ? AND completed = 1", [user.id]);
  const [subRows] = await pool.query("SELECT subscribed, topic_preference FROM email_subscribers WHERE email = ? LIMIT 1", [user.email]);
  const [qaAttemptRows] = await pool.query(
    `SELECT id, quiz_type AS quizType, quiz_slug AS quizSlug, quiz_title AS quizTitle, score,
            total_questions AS totalQuestions, percent, passed, attempt_number AS attemptNumber,
            breakdown_json AS breakdownJson, created_at AS createdAt
     FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 120`,
    [user.id]
  );
  const [certRows] = await pool.query(
    `SELECT id, course_slug AS courseSlug, course_title AS courseTitle, programme_label AS programmeLabel,
            score, total_questions AS totalQuestions, percent, attempt_number AS attemptNumber,
            certificate_code AS certificateCode, issued_at AS issuedAt
     FROM course_certificates WHERE user_id = ? ORDER BY issued_at DESC`,
    [user.id]
  );
  const progress = {};
  for (const r of prRows) {
    progress[r.course_slug] = progress[r.course_slug] || [];
    progress[r.course_slug].push(r.lesson_slug);
  }
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      programme: user.programme,
      emailVerified: Boolean(user.email_verified),
      authProvider: user.auth_provider || "password",
      isAdmin: String(user.email || "").toLowerCase() === getAdminEmail(),
      digestSubscribed: subRows[0] ? Boolean(subRows[0].subscribed) : true,
      topicPreference: subRows[0]?.topic_preference || "all",
      initials: initialsOf(user.name)
    },
    enrollments: enRows.map((r) => r.course_slug),
    progress,
    quizAttempts: qaAttemptRows.map((r) => ({ ...r, passed: Boolean(r.passed) })),
    certificates: certRows
  };
}

function createApiRouter() {
  const router = express.Router();

  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    next();
  });

  // Strict JSON size cap to prevent large-payload DoS
  router.use(express.json({ limit: "256kb" }));

  // CSRF / Cross-Origin Guard for state-changing requests
  router.use(async (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

    const origin = req.headers.origin;
    const host = req.headers.host;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        const allowed = new Set([host, ...(process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)]);
        if (!allowed.has(originHost)) {
          const pool = await getPool().catch(() => null);
          await recordSecurityEvent(pool, req, {
            eventType: "CSRF_BLOCKED",
            severity: "critical",
            details: `Blocked cross-origin ${req.method} from ${origin} to ${req.originalUrl}`,
            notifyAdmin: true
          });
          return res.status(403).json({ error: "Cross-origin request blocked by security policy." });
        }
      } catch {
        return res.status(403).json({ error: "Invalid request origin." });
      }
    }
    next();
  });

  // Endpoint-specific Rate Limiters
  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many authentication attempts. Please wait 15 minutes and try again." }
  });

  const verifyRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many verification attempts. Please wait 15 minutes." }
  });

  const writeRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 45,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Rate limit exceeded. Slow down and try again shortly." }
  });

  router.get("/config", async (_req, res) => {
    const cfg = dbConfig();
    const rawAdsense = String(process.env.ADSENSE_CLIENT_ID || process.env.ADSENSE_PUB_ID || "").trim();
    const pubNum = rawAdsense.replace(/^(ca-)?pub-/i, "").replace(/\D+/g, "");
    res.json({
      paypalClientId: process.env.PAYPAL_CLIENT_ID || "sb",
      paypalMode: process.env.PAYPAL_MODE || "sandbox",
      googleClientId: process.env.GOOGLE_CLIENT_ID || "",
      adsenseClientId: pubNum ? `ca-pub-${pubNum}` : "",
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      dbConfigured: Boolean(cfg.database && cfg.user)
    });
  });

  async function requireDb(res) {
    try {
      const pool = await getPool();
      if (!pool) {
        res.status(503).json({ error: "Hostinger MySQL is not configured yet.", __noDb: true });
        return null;
      }
      return pool;
    } catch {
      res.status(503).json({ error: "Database service unavailable.", __noDb: true });
      return null;
    }
  }

  // Auth: me / register / login / google / verify-email / resend-verification / security-events / logout
  router.all("/auth", async (req, res, next) => {
    const action = String(req.query.action || "");
    if (["login", "register", "google"].includes(action)) {
      return authRateLimiter(req, res, () => handleAuth(req, res, action));
    }
    if (["verify-email", "resend-verification"].includes(action)) {
      return verifyRateLimiter(req, res, () => handleAuth(req, res, action));
    }
    return handleAuth(req, res, action).catch(next);
  });

  async function handleAuth(req, res, action) {
    const pool = await requireDb(res);
    if (!pool) return;

    if (action === "me") {
      const uid = getSessionUserId(req);
      if (!uid) return res.json({ user: null, enrollments: [], progress: {} });
      const [rows] = await pool.query(
        "SELECT id, name, email, programme, email_verified, auth_provider FROM users WHERE id = ?",
        [uid]
      );
      const user = rows[0];
      if (!user) {
        clearSessionCookie(req, res);
        return res.json({ user: null, enrollments: [], progress: {} });
      }
      await touchUserActivity(pool, user.id);
      return res.json(await fetchUserSessionState(pool, user));
    }

    if (action === "security-events") {
      const uid = getSessionUserId(req);
      if (!uid) return res.status(401).json({ error: "Please sign in first." });
      const [events] = await pool.query(
        "SELECT id, event_type AS eventType, severity, ip_address AS ipAddress, details, created_at AS createdAt FROM security_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 15",
        [uid]
      );
      return res.json({ events });
    }

    if (action === "register") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const {
        name = "",
        email = "",
        password = "",
        programme = "certificate-in-nursing",
        ageConfirmed = false,
        marketingOptIn = false
      } = req.body || {};
      const cleanEmail = normalizeEmail(email);
      // Consent is captured per-purpose and never inferred from the request
      // simply having been sent.
      const confirmedAdult = ageConfirmed === true || ageConfirmed === "true" || ageConfirmed === 1;
      const wantsMarketing = marketingOptIn === true || marketingOptIn === "true" || marketingOptIn === 1;
      const cleanName = sanitizeText(name, 120);
      const cleanProgramme = isValidSlug(programme) ? programme : "certificate-in-nursing";

      if (!cleanName || cleanName.length < 2 || !cleanEmail) {
        return res.status(400).json({ error: "Enter a valid full name and email address." });
      }
      if (!confirmedAdult) {
        return res.status(400).json({ error: "You must confirm you are 18 or older to create an account." });
      }
      const pwError = validatePasswordStrength(password);
      if (pwError) {
        return res.status(400).json({ error: pwError });
      }

      const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [cleanEmail]);
      if (existing.length > 0) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }

      const hash = hashPassword(String(password));
      const ip = getClientIp(req);
      const [result] = await pool.query(
        `INSERT INTO users
           (name, email, password_hash, programme, email_verified, auth_provider,
            last_login_at, last_active_at, last_login_ip,
            age_confirmed_18, marketing_opt_in, marketing_opt_in_at,
            consent_accepted_at, consent_version)
         VALUES (?, ?, ?, ?, 0, 'password', NOW(), NOW(), ?, 1, ?, ?, NOW(), ?)`,
        [cleanName, cleanEmail, hash, cleanProgramme, ip, wantsMarketing ? 1 : 0, wantsMarketing ? new Date() : null, POLICY_VERSION]
      );
      const uid = result.insertId;
      const newUser = {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        programme: cleanProgramme,
        email_verified: 0,
        auth_provider: "password"
      };

      const emailSent = await issueEmailVerification(pool, req, newUser);
      // Only subscribe on an explicit, unticked-by-default opt-in. Creating an
      // account is not consent to marketing (GDPR Art.7(4), PECR reg.22,
      // Uganda DPPA s.7).
      if (wantsMarketing) {
        await upsertSubscriber(pool, { email: cleanEmail, name: cleanName, source: "signup", topicPreference: cleanProgramme });
      }
      await recordSecurityEvent(pool, req, {
        userId: uid,
        email: cleanEmail,
        eventType: "REGISTER_SUCCESS",
        severity: "info",
        details: `New password account registered (policy ${POLICY_VERSION}, age18=yes, marketing=${wantsMarketing ? "yes" : "no"})`
      });

      setSessionCookie(req, res, uid);
      return res.json({
        ...(await fetchUserSessionState(pool, newUser)),
        verificationEmailSent: emailSent
      });
    }

    if (action === "login") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const { email = "", password = "" } = req.body || {};
      const cleanEmail = normalizeEmail(email);
      if (!cleanEmail || !password) {
        return res.status(400).json({ error: "Email and password are required." });
      }

      const [rows] = await pool.query(
        "SELECT id, name, email, password_hash, programme, email_verified, auth_provider, failed_login_attempts, locked_until, last_login_ip FROM users WHERE email = ?",
        [cleanEmail]
      );
      const user = rows[0];

      if (user?.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        const mins = Math.max(1, Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000));
        return res.status(429).json({
          error: `Account temporarily locked due to repeated failed logins. Try again in ${mins} minute(s).`
        });
      }

      if (!user || !verifyPassword(String(password), user.password_hash)) {
        if (user) {
          const nextAttempts = Number(user.failed_login_attempts || 0) + 1;
          if (nextAttempts >= 5) {
            const lockUntil = new Date(Date.now() + 15 * 60 * 1000);
            await pool.query(
              "UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?",
              [nextAttempts, lockUntil, user.id]
            );
            await recordSecurityEvent(pool, req, {
              userId: user.id,
              email: user.email,
              eventType: "ACCOUNT_LOCKED",
              severity: "critical",
              details: `Account locked for 15 minutes after ${nextAttempts} failed login attempts`,
              notifyUser: true,
              notifyAdmin: true
            });
            return res.status(429).json({
              error: "Too many failed login attempts. Your account is locked for 15 minutes and a security alert has been sent."
            });
          }
          await pool.query("UPDATE users SET failed_login_attempts = ? WHERE id = ?", [nextAttempts, user.id]);
          await recordSecurityEvent(pool, req, {
            userId: user.id,
            email: user.email,
            eventType: "LOGIN_FAILED",
            severity: "warn",
            details: `Failed password attempt (${nextAttempts}/5)`
          });
        } else {
          await recordSecurityEvent(pool, req, {
            email: cleanEmail,
            eventType: "LOGIN_FAILED",
            severity: "warn",
            details: "Failed login attempt for unknown email"
          });
        }
        return res.status(401).json({ error: "Invalid email or password." });
      }

      const ip = getClientIp(req);
      const isNewIp = Boolean(user.last_login_ip && user.last_login_ip !== ip);
      await pool.query(
        "UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_active_at = NOW(), last_login_ip = ? WHERE id = ?",
        [ip, user.id]
      );

      await recordSecurityEvent(pool, req, {
        userId: user.id,
        email: user.email,
        eventType: isNewIp ? "NEW_IP_LOGIN" : "LOGIN_SUCCESS",
        severity: isNewIp ? "warn" : "info",
        details: isNewIp ? `Sign-in from new IP (${ip}, previous ${user.last_login_ip})` : "Password sign-in succeeded",
        notifyUser: isNewIp
      });

      setSessionCookie(req, res, user.id);
      return res.json(await fetchUserSessionState(pool, user));
    }

    if (action === "google") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const googleClientId = process.env.GOOGLE_CLIENT_ID || "";
      if (!googleClientId) {
        return res.status(501).json({ error: "Google Login is not configured on the server yet (missing GOOGLE_CLIENT_ID)." });
      }

      const credential = String(req.body?.credential || "").trim();
      if (!credential) {
        return res.status(400).json({ error: "Missing Google credential token." });
      }

      let tokenInfo = null;
      try {
        const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        if (!verifyRes.ok) {
          return res.status(401).json({ error: "Invalid or expired Google Sign-In token." });
        }
        tokenInfo = await verifyRes.json();
      } catch {
        return res.status(502).json({ error: "Could not verify Google token with Google servers." });
      }

      const validIss = tokenInfo.iss === "accounts.google.com" || tokenInfo.iss === "https://accounts.google.com";
      const validAud = tokenInfo.aud === googleClientId;
      const verifiedEmail = tokenInfo.email_verified === "true" || tokenInfo.email_verified === true;
      const notExpired = Number(tokenInfo.exp || 0) * 1000 > Date.now();
      const cleanEmail = normalizeEmail(tokenInfo.email);

      if (!validIss || !validAud || !verifiedEmail || !notExpired || !cleanEmail) {
        await recordSecurityEvent(pool, req, {
          email: cleanEmail,
          eventType: "GOOGLE_TOKEN_REJECTED",
          severity: "critical",
          details: "Google ID token failed audience, issuer, expiry, or verified-email check",
          notifyAdmin: true
        });
        return res.status(401).json({ error: "Google Sign-In verification failed." });
      }

      // The Google button cannot carry a checkbox, so the client sends the
      // consent state captured beside it. Required only when the account is
      // being created; returning users are not re-asked.
      const gAgeConfirmed = req.body?.ageConfirmed === true || req.body?.ageConfirmed === "true";
      const gMarketing = req.body?.marketingOptIn === true || req.body?.marketingOptIn === "true";

      const googleSub = sanitizeText(tokenInfo.sub || "", 128);
      const googleName = sanitizeText(tokenInfo.name || cleanEmail.split("@")[0], 120);
      const ip = getClientIp(req);

      const [rows] = await pool.query(
        "SELECT id, name, email, programme, email_verified, auth_provider, last_login_ip FROM users WHERE email = ?",
        [cleanEmail]
      );
      let user = rows[0];

      if (!user) {
        if (!gAgeConfirmed) {
          return res.status(400).json({
            error: "Confirm you are 18 or older before creating an account with Google.",
            needsConsent: true
          });
        }
        const randomHash = hashPassword(crypto.randomBytes(32).toString("hex"));
        const [result] = await pool.query(
          `INSERT INTO users
             (name, email, password_hash, programme, email_verified, auth_provider, google_sub,
              last_login_at, last_active_at, last_login_ip,
              age_confirmed_18, marketing_opt_in, marketing_opt_in_at,
              consent_accepted_at, consent_version)
           VALUES (?, ?, ?, 'certificate-in-nursing', 1, 'google', ?, NOW(), NOW(), ?, 1, ?, ?, NOW(), ?)`,
          [googleName, cleanEmail, randomHash, googleSub, ip, gMarketing ? 1 : 0, gMarketing ? new Date() : null, POLICY_VERSION]
        );
        user = {
          id: result.insertId,
          name: googleName,
          email: cleanEmail,
          programme: "certificate-in-nursing",
          email_verified: 1,
          auth_provider: "google"
        };
        // Same rule as the password path: subscribe only on explicit opt-in.
        if (gMarketing) {
          await upsertSubscriber(pool, { email: user.email, name: user.name, source: "google" });
        }
        const welcomeMail = buildWelcomeVerificationEmail({ name: user.name, authProvider: "google" });
        await sendBrandedEmail(pool, { to: user.email, ...welcomeMail, category: "transactional" });
        await recordSecurityEvent(pool, req, {
          userId: user.id,
          email: user.email,
          eventType: "GOOGLE_REGISTER",
          severity: "info",
          details: "New account created via Google Sign-In"
        });
      } else {
        const isNewIp = Boolean(user.last_login_ip && user.last_login_ip !== ip);
        await pool.query(
          "UPDATE users SET email_verified = 1, google_sub = COALESCE(google_sub, ?), failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_active_at = NOW(), last_login_ip = ? WHERE id = ?",
          [googleSub, ip, user.id]
        );
        user.email_verified = 1;
        await recordSecurityEvent(pool, req, {
          userId: user.id,
          email: user.email,
          eventType: isNewIp ? "NEW_IP_LOGIN" : "GOOGLE_LOGIN",
          severity: isNewIp ? "warn" : "info",
          details: isNewIp ? `Google sign-in from new IP (${ip})` : "Google sign-in succeeded",
          notifyUser: isNewIp
        });
      }

      setSessionCookie(req, res, user.id);
      return res.json(await fetchUserSessionState(pool, user));
    }

    if (action === "verify-email") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const uid = getSessionUserId(req);
      if (!uid) return res.status(401).json({ error: "Please sign in first." });

      const code = String(req.body?.code || "").trim();
      if (!/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: "Enter the 6-digit verification code." });
      }

      const [evRows] = await pool.query(
        "SELECT id, code_hash, attempts, expires_at FROM email_verifications WHERE user_id = ? ORDER BY id DESC LIMIT 1",
        [uid]
      );
      const ev = evRows[0];
      if (!ev || new Date(ev.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: "Verification code expired. Please request a new code." });
      }
      if (ev.attempts >= 5) {
        return res.status(429).json({ error: "Too many incorrect codes. Please request a new code." });
      }

      const candidateHash = hashOtp(code);
      if (candidateHash !== ev.code_hash) {
        await pool.query("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?", [ev.id]);
        return res.status(400).json({ error: "Incorrect verification code." });
      }

      await pool.query("UPDATE users SET email_verified = 1 WHERE id = ?", [uid]);
      await pool.query("DELETE FROM email_verifications WHERE user_id = ?", [uid]);

      const [uRows] = await pool.query(
        "SELECT id, name, email, programme, email_verified, auth_provider FROM users WHERE id = ?",
        [uid]
      );
      const user = uRows[0];
      await recordSecurityEvent(pool, req, {
        userId: uid,
        email: user?.email || "",
        eventType: "EMAIL_VERIFIED",
        severity: "info",
        details: "Email address verified via 6-digit OTP"
      });

      return res.json({ ok: true, ...(await fetchUserSessionState(pool, user)) });
    }

    if (action === "resend-verification") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const uid = getSessionUserId(req);
      if (!uid) return res.status(401).json({ error: "Please sign in first." });

      const [uRows] = await pool.query(
        "SELECT id, name, email, email_verified FROM users WHERE id = ?",
        [uid]
      );
      const user = uRows[0];
      if (!user) return res.status(404).json({ error: "Account not found." });
      if (user.email_verified) return res.json({ ok: true, alreadyVerified: true });

      const sent = await issueEmailVerification(pool, req, user);
      return res.json({ ok: true, verificationEmailSent: sent });
    }

    if (action === "preferences") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
      const uid = getSessionUserId(req);
      if (!uid) return res.status(401).json({ error: "Please sign in first." });
      const [uRows] = await pool.query("SELECT id, name, email, programme, email_verified, auth_provider FROM users WHERE id = ?", [uid]);
      const user = uRows[0];
      if (!user) return res.status(404).json({ error: "User not found." });

      const subscribed = req.body?.digestSubscribed !== false ? 1 : 0;
      const topicPreference = sanitizeText(req.body?.topicPreference || "all", 120) || "all";
      await pool.query(
        `INSERT INTO email_subscribers (email, name, source, topic_preference, subscribed)
         VALUES (?, ?, 'dashboard', ?, ?)
         ON DUPLICATE KEY UPDATE topic_preference = VALUES(topic_preference), subscribed = VALUES(subscribed)`,
        [user.email, user.name, topicPreference, subscribed]
      );
      return res.json(await fetchUserSessionState(pool, user));
    }

    if (action === "logout") {
      clearSessionCookie(req, res);
      return res.json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown auth action." });
  }

  // Free Enrollments (strictly verified against server catalog free status)
  router.post("/enrollments", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in first." });

    const courseSlug = String(req.body?.courseSlug || "").trim();
    if (!isValidSlug(courseSlug)) return res.status(400).json({ error: "Invalid courseSlug." });

    const catalogPrices = getCatalogPrices();
    if (!catalogPrices) {
      return res.status(503).json({ error: "Course catalog is temporarily unavailable." });
    }
    const courseInfo = catalogPrices.courseMap.get(courseSlug);
    if (!courseInfo) {
      return res.status(404).json({ error: "Unknown courseSlug." });
    }
    if (!courseInfo.isFree || courseInfo.priceUsd > 0) {
      await recordSecurityEvent(pool, req, {
        userId: uid,
        eventType: "SUSPICIOUS_ENROLLMENT",
        severity: "critical",
        details: `Blocked free enrollment attempt on paid course "${courseSlug}" ($${courseInfo.priceUsd.toFixed(2)})`,
        notifyAdmin: true
      });
      return res.status(403).json({ error: "Paid courses cannot be enrolled via the free enrollment endpoint." });
    }

    await pool.query("INSERT IGNORE INTO enrollments (user_id, course_slug, access_type) VALUES (?, ?, 'free')", [uid, courseSlug]);
    const [enRows] = await pool.query("SELECT course_slug FROM enrollments WHERE user_id = ?", [uid]);
    return res.json({ enrollments: enRows.map((r) => r.course_slug) });
  });

  async function fetchPayPalAccessToken() {
    const clientId = process.env.PAYPAL_CLIENT_ID || "";
    const secret = process.env.PAYPAL_SECRET || "";
    const isLive = (process.env.PAYPAL_MODE || "sandbox") === "live";
    const baseUrl = isLive ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    if (!clientId || !secret) {
      return { error: "PayPal API credentials are not set in Hostinger Environment Variables.", status: 500 };
    }
    const authHeader = Buffer.from(`${clientId}:${secret}`).toString("base64");
    const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });
    const tokenData = await tokenRes.json();
    if (!tokenData?.access_token) {
      return { error: "Could not authenticate with PayPal API.", status: 502 };
    }
    return { accessToken: tokenData.access_token, baseUrl };
  }

  // PayPal Server-Side Verification & Capture (with Replay & Amount Tamper Protection)
  router.post("/paypal-capture", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in first." });

    const { orderId = "", items = [], payerEmail = "" } = req.body || {};
    const cleanOrderId = String(orderId || "").trim();
    if (!/^[A-Z0-9-]{8,64}$/i.test(cleanOrderId) || !Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ error: "Invalid PayPal orderId or items." });
    }

    // Prevent orderId replay across accounts
    const [existingOrders] = await pool.query("SELECT id, user_id FROM orders WHERE paypal_order_id = ?", [cleanOrderId]);
    if (existingOrders.length > 0) {
      if (existingOrders[0].user_id !== uid) {
        await recordSecurityEvent(pool, req, {
          userId: uid,
          eventType: "SUSPICIOUS_ORDER",
          severity: "critical",
          details: `Attempted replay of PayPal order ${cleanOrderId} owned by user ${existingOrders[0].user_id}`,
          notifyAdmin: true
        });
        return res.status(409).json({ error: "This PayPal order has already been claimed." });
      }
      const [enRows] = await pool.query("SELECT course_slug FROM enrollments WHERE user_id = ?", [uid]);
      return res.json({ orderId: cleanOrderId, enrollments: enRows.map((r) => r.course_slug) });
    }

    const catalogPrices = getCatalogPrices();
    if (!catalogPrices) {
      return res.status(503).json({ error: "Course catalog pricing is temporarily unavailable." });
    }

    const verifiedItems = [];
    const verifiedSlugSet = new Set();
    let expectedTotal = 0;

    for (const rawItem of items) {
      const slug = String(rawItem?.slug || "").trim();
      if (!isValidSlug(slug)) {
        return res.status(400).json({ error: "Invalid item slug in order." });
      }
      const catalogEntry = catalogPrices.bundleMap.get(slug) || catalogPrices.courseMap.get(slug);
      if (!catalogEntry) {
        return res.status(400).json({ error: `Unknown catalog item in order: ${slug}` });
      }
      expectedTotal += Number(catalogEntry.priceUsd || 0);
      verifiedItems.push({
        slug: catalogEntry.slug,
        title: catalogEntry.title,
        priceUsd: catalogEntry.priceUsd
      });
      for (const s of catalogEntry.courseSlugs) {
        if (isValidSlug(s)) verifiedSlugSet.add(s);
      }
    }

    if (expectedTotal <= 0 || verifiedSlugSet.size === 0) {
      return res.status(400).json({ error: "Order contains no paid catalog items." });
    }

    const isLive = (process.env.PAYPAL_MODE || "sandbox") === "live";
    const baseUrl = isLive ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const tokenRes = await fetchPayPalAccessToken();
    if (tokenRes.error) {
      return res.status(tokenRes.status || 502).json({ error: tokenRes.error });
    }

    const orderRes = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(cleanOrderId)}`, {
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        "Content-Type": "application/json"
      }
    });
    const orderData = await orderRes.json();
    if (orderData?.status !== "COMPLETED") {
      return res.status(402).json({ error: "PayPal order is not completed." });
    }

    const amountObj = orderData?.purchase_units?.[0]?.amount || {};
    const paidAmount = Number(amountObj.value || 0);
    const paidCurrency = String(amountObj.currency_code || "").toUpperCase();

    if (paidCurrency !== "USD") {
      await recordSecurityEvent(pool, req, {
        userId: uid,
        eventType: "SUSPICIOUS_ORDER",
        severity: "critical",
        details: `Order ${cleanOrderId} paid in unexpected currency "${paidCurrency || "MISSING"}" (expected USD)`,
        notifyAdmin: true
      });
      return res.status(402).json({ error: "PayPal order currency must be USD." });
    }

    if (paidAmount + 0.05 < expectedTotal) {
      await recordSecurityEvent(pool, req, {
        userId: uid,
        eventType: "SUSPICIOUS_ORDER",
        severity: "critical",
        details: `Order ${cleanOrderId} paid $${paidAmount} USD but server catalog requires $${expectedTotal.toFixed(2)} USD`,
        notifyAdmin: true
      });
      return res.status(402).json({ error: "Paid amount does not match course catalog price." });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [ordRes] = await conn.query(
        "INSERT INTO orders (user_id, paypal_order_id, payer_email, amount_usd, status, items_json) VALUES (?, ?, ?, ?, 'COMPLETED', ?)",
        [uid, cleanOrderId, sanitizeText(payerEmail, 190), paidAmount, JSON.stringify(verifiedItems)]
      );
      const dbOrderId = ordRes.insertId || null;
      for (const s of verifiedSlugSet) {
        await conn.query(
          "INSERT IGNORE INTO enrollments (user_id, course_slug, order_id, access_type) VALUES (?, ?, ?, 'purchased')",
          [uid, s, dbOrderId]
        );
      }
      await conn.commit();
    } catch {
      await conn.rollback();
      return res.status(500).json({ error: "Failed to save enrollment." });
    } finally {
      conn.release();
    }

    const [uRows] = await pool.query("SELECT name, email FROM users WHERE id = ?", [uid]);
    if (uRows[0]?.email) {
      const receipt = buildPaymentReceiptEmail({
        name: uRows[0].name,
        orderId: cleanOrderId,
        amountUsd: paidAmount,
        items: verifiedItems
      });
      await sendBrandedEmail(pool, { to: uRows[0].email, ...receipt, category: "transactional" });
    }

    const [enRows] = await pool.query("SELECT course_slug FROM enrollments WHERE user_id = ?", [uid]);
    return res.json({ orderId: cleanOrderId, enrollments: enRows.map((r) => r.course_slug) });
  });

  // Cryptographically Verified PayPal Webhook Receiver (Refund Revocation & Capture Reconciliation)
  router.post("/paypal-webhook", async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;

    const webhookId = String(process.env.PAYPAL_WEBHOOK_ID || "").trim();
    if (!webhookId) {
      return res.status(503).json({ error: "PAYPAL_WEBHOOK_ID is not configured in environment variables." });
    }

    const transmissionId = String(req.headers["paypal-transmission-id"] || "");
    const transmissionTime = String(req.headers["paypal-transmission-time"] || "");
    const certUrl = String(req.headers["paypal-cert-url"] || "");
    const authAlgo = String(req.headers["paypal-auth-algo"] || "");
    const transmissionSig = String(req.headers["paypal-transmission-sig"] || "");
    const webhookEvent = req.body;

    if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig || !webhookEvent?.event_type) {
      return res.status(400).json({ error: "Missing PayPal webhook signature headers or event body." });
    }

    const tokenRes = await fetchPayPalAccessToken();
    if (tokenRes.error) {
      return res.status(tokenRes.status || 502).json({ error: tokenRes.error });
    }

    const verifyRes = await fetch(`${tokenRes.baseUrl}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        transmission_id: transmissionId,
        transmission_time: transmissionTime,
        cert_url: certUrl,
        auth_algo: authAlgo,
        transmission_sig: transmissionSig,
        webhook_id: webhookId,
        webhook_event: webhookEvent
      })
    });
    const verifyJson = await verifyRes.json();
    if (verifyJson?.verification_status !== "SUCCESS") {
      await recordSecurityEvent(pool, req, {
        eventType: "PAYPAL_WEBHOOK_INVALID",
        severity: "critical",
        details: `Invalid PayPal webhook signature for event ${sanitizeText(webhookEvent.id, 64)} (${sanitizeText(webhookEvent.event_type, 64)})`,
        notifyAdmin: true
      });
      return res.status(401).json({ error: "Webhook signature verification failed." });
    }

    const eventType = String(webhookEvent.event_type || "");
    const resource = webhookEvent.resource || {};
    const relatedOrderId = String(
      resource?.supplementary_data?.related_ids?.order_id ||
      (eventType.startsWith("CHECKOUT.ORDER") ? resource?.id : "") ||
      ""
    ).trim();

    if (eventType === "PAYMENT.CAPTURE.COMPLETED" && relatedOrderId) {
      await pool.query("UPDATE orders SET status = 'COMPLETED' WHERE paypal_order_id = ? AND status != 'REFUNDED'", [relatedOrderId]);
      return res.json({ ok: true, handled: eventType, orderId: relatedOrderId });
    }

    if ((eventType === "PAYMENT.CAPTURE.REFUNDED" || eventType === "PAYMENT.CAPTURE.REVERSED") && relatedOrderId) {
      const [ordRows] = await pool.query("SELECT id, user_id FROM orders WHERE paypal_order_id = ?", [relatedOrderId]);
      if (ordRows[0]) {
        await pool.query("UPDATE orders SET status = 'REFUNDED' WHERE id = ?", [ordRows[0].id]);
        await pool.query("DELETE FROM enrollments WHERE order_id = ? AND access_type = 'purchased'", [ordRows[0].id]);
        await recordSecurityEvent(pool, req, {
          userId: ordRows[0].user_id,
          eventType: "PAYPAL_REFUND_REVOKED",
          severity: "warn",
          details: `PayPal ${eventType} revoked purchased enrollments for order ${relatedOrderId}`,
          notifyAdmin: true
        });
      }
      return res.json({ ok: true, handled: eventType, orderId: relatedOrderId });
    }

    return res.json({ ok: true, ignored: eventType });
  });

  // Course Progress
  router.post("/progress", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in first." });

    const { courseSlug = "", lessonSlug = "", completed = true } = req.body || {};
    if (!isValidSlug(courseSlug) || !isValidSlug(lessonSlug)) {
      return res.status(400).json({ error: "Invalid courseSlug or lessonSlug." });
    }
    await pool.query(
      "INSERT INTO course_progress (user_id, course_slug, lesson_slug, completed) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE completed = VALUES(completed)",
      [uid, courseSlug, lessonSlug, completed ? 1 : 0]
    );
    await touchUserActivity(pool, uid);
    const [prRows] = await pool.query("SELECT course_slug, lesson_slug FROM course_progress WHERE user_id = ? AND completed = 1", [uid]);
    const progress = {};
    for (const r of prRows) {
      progress[r.course_slug] = progress[r.course_slug] || [];
      progress[r.course_slug].push(r.lesson_slug);
    }
    return res.json({ progress });
  });

  // Free Major Topic & Session Quiz Submission (Sign-in mandatory; automatically emails results)
  router.post("/quiz-submit", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in before taking and submitting quizzes." });

    const [uRows] = await pool.query("SELECT id, name, email FROM users WHERE id = ? LIMIT 1", [uid]);
    const user = uRows[0];
    if (!user) return res.status(401).json({ error: "Account not found. Please sign in again." });

    const {
      quizType = "topic_free",
      quizSlug = "",
      quizTitle = "",
      score = 0,
      totalQuestions = 0,
      breakdown = {},
      reviewItems = [],
      sendEmail = true
    } = req.body || {};

    const cleanSlug = sanitizeText(quizSlug, 140);
    const cleanTitle = sanitizeText(quizTitle, 255);
    const allowedType = ["topic_free", "course_session"].includes(quizType) ? quizType : "topic_free";
    const total = Math.max(1, Math.min(100, Number(totalQuestions) || 0));
    const safeScore = Math.max(0, Math.min(total, Number(score) || 0));
    if (!cleanSlug || !cleanTitle) {
      return res.status(400).json({ error: "Valid quiz identifier and title are required." });
    }

    const percent = Math.round((safeScore / total) * 100);
    const passed = percent >= 60 ? 1 : 0;

    const [[cntRow]] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM quiz_attempts WHERE user_id = ? AND quiz_type = ? AND quiz_slug = ?",
      [uid, allowedType, cleanSlug]
    );
    const attemptNumber = Number(cntRow?.cnt || 0) + 1;

    await pool.query(
      `INSERT INTO quiz_attempts (user_id, quiz_type, quiz_slug, quiz_title, score, total_questions, percent, passed, attempt_number, breakdown_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid, allowedType, cleanSlug, cleanTitle, safeScore, total, percent, passed, attemptNumber, JSON.stringify(breakdown || {})]
    );
    await touchUserActivity(pool, uid);

    let emailSent = false;
    if (sendEmail && user.email) {
      try {
        const mail = buildQuizResultEmail({
          name: user.name,
          topicTitle: cleanTitle,
          score: safeScore,
          totalQuestions: total,
          passed: Boolean(passed),
          breakdown,
          reviewItems: Array.isArray(reviewItems) ? reviewItems : []
        });
        const emailRes = await sendBrandedEmail(pool, {
          to: user.email,
          ...mail,
          category: "quiz_result"
        });
        emailSent = Boolean(emailRes?.sent);
      } catch (err) {
        console.warn("[Quiz Email Warning]", err?.message || err);
      }
    }

    const [qaAttemptRows] = await pool.query(
      `SELECT id, quiz_type AS quizType, quiz_slug AS quizSlug, quiz_title AS quizTitle, score,
              total_questions AS totalQuestions, percent, passed, attempt_number AS attemptNumber,
              breakdown_json AS breakdownJson, created_at AS createdAt
       FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 120`,
      [uid]
    );

    return res.json({
      ok: true,
      attempt: {
        quizType: allowedType,
        quizSlug: cleanSlug,
        quizTitle: cleanTitle,
        score: safeScore,
        totalQuestions: total,
        percent,
        passed: Boolean(passed),
        attemptNumber
      },
      emailSent,
      quizAttempts: qaAttemptRows.map((r) => ({ ...r, passed: Boolean(r.passed) }))
    });
  });

  // Final Course Evaluation (30 Questions, 60% Passmark, Max 4 Attempts -> Certificate of Completion)
  router.post("/course-eval", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in to submit the Final Course Evaluation." });

    const [uRows] = await pool.query("SELECT id, name, email FROM users WHERE id = ? LIMIT 1", [uid]);
    const user = uRows[0];
    if (!user) return res.status(401).json({ error: "Account not found. Please sign in again." });

    const {
      courseSlug = "",
      courseTitle = "",
      programmeLabel = "",
      score = 0,
      totalQuestions = 30,
      breakdown = {}
    } = req.body || {};

    if (!isValidSlug(courseSlug)) {
      return res.status(400).json({ error: "Invalid course slug." });
    }

    const catalogPrices = getCatalogPrices();
    const courseInfo = catalogPrices?.courseMap.get(courseSlug);
    if (catalogPrices && !courseInfo) {
      return res.status(404).json({ error: "Unknown course slug." });
    }
    const isAdmin = String(user.email || "").toLowerCase() === getAdminEmail();
    if (!isAdmin && (!courseInfo || !courseInfo.isFree)) {
      const [enRows] = await pool.query(
        "SELECT 1 FROM enrollments WHERE user_id = ? AND (course_slug = ? OR course_slug = 'all-access-pass') LIMIT 1",
        [uid, courseSlug]
      );
      if (enRows.length === 0) {
        return res.status(403).json({ error: "Enroll in or purchase this course before taking its Final Evaluation." });
      }
    }
    const cleanTitle = sanitizeText(courseTitle || courseSlug, 255);
    const cleanProgramme = sanitizeText(programmeLabel || "", 120);
    const total = Math.max(10, Math.min(60, Number(totalQuestions) || 30));
    const safeScore = Math.max(0, Math.min(total, Number(score) || 0));
    const percent = Math.round((safeScore / total) * 100);
    const passed = percent >= 60;

    const [existingCertRows] = await pool.query(
      `SELECT id, course_slug AS courseSlug, course_title AS courseTitle, programme_label AS programmeLabel,
              score, total_questions AS totalQuestions, percent, attempt_number AS attemptNumber,
              certificate_code AS certificateCode, issued_at AS issuedAt
       FROM course_certificates WHERE user_id = ? AND course_slug = ? LIMIT 1`,
      [uid, courseSlug]
    );

    const [[cntRow]] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM quiz_attempts WHERE user_id = ? AND quiz_type = 'course_final' AND quiz_slug = ?",
      [uid, courseSlug]
    );
    const attemptsUsed = Number(cntRow?.cnt || 0);
    const MAX_ATTEMPTS = 4;

    if (attemptsUsed >= MAX_ATTEMPTS && !existingCertRows[0]) {
      return res.status(400).json({
        error: "You have used all 4 allowed evaluation attempts for this course. Please review the study units or contact support@nursinguganda.com for tutor reset assistance.",
        attemptsUsed,
        maxAttempts: MAX_ATTEMPTS
      });
    }

    const attemptNumber = attemptsUsed + 1;
    await pool.query(
      `INSERT INTO quiz_attempts (user_id, quiz_type, quiz_slug, quiz_title, score, total_questions, percent, passed, attempt_number, breakdown_json)
       VALUES (?, 'course_final', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid, courseSlug, `${cleanTitle} (Final Evaluation)`, safeScore, total, percent, passed ? 1 : 0, attemptNumber, JSON.stringify(breakdown || {})]
    );

    let certificate = existingCertRows[0] || null;
    let emailSent = false;

    if (passed) {
      const yr = new Date().getFullYear();
      const certHash = crypto
        .createHash("sha256")
        .update(`${uid}:${courseSlug}:nu-cert-salt`)
        .digest("hex")
        .slice(0, 8)
        .toUpperCase();
      const certCode = existingCertRows[0]?.certificateCode || `NU-${yr}-${certHash}`;

      if (!existingCertRows[0]) {
        await pool.query(
          `INSERT INTO course_certificates (user_id, course_slug, course_title, programme_label, score, total_questions, percent, attempt_number, certificate_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [uid, courseSlug, cleanTitle, cleanProgramme, safeScore, total, percent, attemptNumber, certCode]
        );
      } else if (percent > Number(existingCertRows[0].percent || 0)) {
        await pool.query(
          `UPDATE course_certificates SET score = ?, percent = ?, attempt_number = ? WHERE user_id = ? AND course_slug = ?`,
          [safeScore, percent, attemptNumber, uid, courseSlug]
        );
      }

      const [updatedCertRows] = await pool.query(
        `SELECT id, course_slug AS courseSlug, course_title AS courseTitle, programme_label AS programmeLabel,
                score, total_questions AS totalQuestions, percent, attempt_number AS attemptNumber,
                certificate_code AS certificateCode, issued_at AS issuedAt
         FROM course_certificates WHERE user_id = ? AND course_slug = ? LIMIT 1`,
        [uid, courseSlug]
      );
      certificate = updatedCertRows[0] || null;

      if (user.email && certificate && !existingCertRows[0]) {
        try {
          const mail = buildCertificateEmail({
            name: user.name,
            courseTitle: cleanTitle,
            score: safeScore,
            totalQuestions: total,
            certificateCode: certificate.certificateCode,
            attemptNumber
          });
          const emailRes = await sendBrandedEmail(pool, {
            to: user.email,
            ...mail,
            category: "certificate"
          });
          emailSent = Boolean(emailRes?.sent);
        } catch (err) {
          console.warn("[Certificate Email Warning]", err?.message || err);
        }
      }
    }

    const [qaAttemptRows] = await pool.query(
      `SELECT id, quiz_type AS quizType, quiz_slug AS quizSlug, quiz_title AS quizTitle, score,
              total_questions AS totalQuestions, percent, passed, attempt_number AS attemptNumber,
              breakdown_json AS breakdownJson, created_at AS createdAt
       FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 120`,
      [uid]
    );
    const [allCerts] = await pool.query(
      `SELECT id, course_slug AS courseSlug, course_title AS courseTitle, programme_label AS programmeLabel,
              score, total_questions AS totalQuestions, percent, attempt_number AS attemptNumber,
              certificate_code AS certificateCode, issued_at AS issuedAt
       FROM course_certificates WHERE user_id = ? ORDER BY issued_at DESC`,
      [uid]
    );

    return res.json({
      ok: true,
      passed,
      score: safeScore,
      totalQuestions: total,
      percent,
      attemptNumber,
      attemptsRemaining: Math.max(0, MAX_ATTEMPTS - attemptNumber),
      certificate,
      certificates: allCerts,
      quizAttempts: qaAttemptRows.map((r) => ({ ...r, passed: Boolean(r.passed) })),
      emailSent
    });
  });

  // Course Q&A
  router.all("/qa", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;

    if (req.method === "GET") {
      const courseSlug = String(req.query.course || "").trim();
      if (!isValidSlug(courseSlug)) return res.json({ questions: [] });
      const [rows] = await pool.query(
        "SELECT id, course_slug AS courseSlug, user_name AS userName, title, body, created_at AS createdAt FROM course_qa WHERE course_slug = ? ORDER BY created_at DESC LIMIT 50",
        [courseSlug]
      );
      return res.json({ questions: rows });
    }

    const uid = getSessionUserId(req);
    if (!uid) return res.status(401).json({ error: "Please sign in to post a question." });
    const { courseSlug = "", title = "", body = "" } = req.body || {};
    const cleanTitle = sanitizeText(title, 200);
    const cleanBody = sanitizeText(body, 2500);
    if (!isValidSlug(courseSlug) || !cleanTitle || !cleanBody) {
      return res.status(400).json({ error: "Valid course, question title, and details are required." });
    }
    const [uRows] = await pool.query("SELECT name FROM users WHERE id = ?", [uid]);
    const userName = uRows[0]?.name || "Nursing Student";
    await pool.query(
      "INSERT INTO course_qa (course_slug, user_id, user_name, title, body) VALUES (?, ?, ?, ?, ?)",
      [courseSlug, uid, userName, cleanTitle, cleanBody]
    );
    const [rows] = await pool.query(
      "SELECT id, course_slug AS courseSlug, user_name AS userName, title, body, created_at AS createdAt FROM course_qa WHERE course_slug = ? ORDER BY created_at DESC LIMIT 50",
      [courseSlug]
    );
    return res.json({ questions: rows });
  });

  // Free eBook Download Lead Tracking
  router.post("/ebooks", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const { ebookSlug = "", email = "guest", marketingOptIn = false } = req.body || {};
    if (!isValidSlug(ebookSlug)) return res.status(400).json({ error: "Invalid ebookSlug." });
    const cleanEmail = email === "guest" ? "guest" : normalizeEmail(email) || "guest";
    const wantsMarketing = marketingOptIn === true || marketingOptIn === "true" || marketingOptIn === 1;
    await pool.query("INSERT INTO ebook_downloads (ebook_slug, email) VALUES (?, ?)", [ebookSlug, cleanEmail]);
    // Downloading a free eBook is not consent to a mailing list. Subscribe only
    // when the reader ticked the box beside the email field.
    if (cleanEmail !== "guest" && wantsMarketing) {
      await upsertSubscriber(pool, { email: cleanEmail, source: "ebook", topicPreference: ebookSlug });
    }
    return res.json({ ok: true });
  });

  // Public Email Collector (Footer / Study Digest Opt-In)
  router.post("/subscribe", writeRateLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const cleanEmail = normalizeEmail(req.body?.email || "");
    const cleanName = sanitizeText(req.body?.name || "", 120);
    const source = sanitizeText(req.body?.source || "footer", 64);
    const topicPreference = sanitizeText(req.body?.topicPreference || "all", 120);
    if (!cleanEmail) return res.status(400).json({ error: "Enter a valid email address." });

    await upsertSubscriber(pool, { email: cleanEmail, name: cleanName, source, topicPreference });
    const mail = buildWeeklyDigestEmail({
      name: cleanName || "Nursing Colleague",
      email: cleanEmail,
      unsubscribeUrl: buildSignedUnsubscribeUrl(cleanEmail),
      subject: "Subscribed: Nursing Uganda Weekly Study Digest",
      topicTitle: "You're subscribed to Nursing Uganda Weekly Updates",
      summary: "Every week you'll receive high-yield UNMEB revision agendas, new referenced study eBooks, and clinical guideline updates.",
      highlights: [
        "50 students/day staggered delivery for reliable inbox arrival",
        "Zero spam — strictly Nursing & Midwifery academic updates",
        "Unsubscribe anytime with 1 click"
      ],
      ctaUrl: "https://nursinguganda.com/ebooks"
    });
    await sendBrandedEmail(pool, { to: cleanEmail, ...mail, category: "transactional" });
    return res.json({ ok: true, email: cleanEmail });
  });

  // Public Contact & Support Desk Form (/contact)
  router.post("/contact", writeRateLimiter, async (req, res) => {
    const cleanEmail = normalizeEmail(req.body?.email || "");
    const cleanName = sanitizeText(req.body?.name || "", 120);
    const topic = sanitizeText(req.body?.topic || "General Support", 80);
    const message = sanitizeText(req.body?.message || "", 2400);
    if (!cleanEmail) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!cleanName || cleanName.length < 2) return res.status(400).json({ error: "Please enter your name." });
    if (!message || message.length < 10) return res.status(400).json({ error: "Please enter a clear message (at least 10 characters)." });

    let pool = null;
    try {
      pool = await getPool();
    } catch {}

    const destDesk = topic.toLowerCase().includes("clinical") || topic.toLowerCase().includes("editorial")
      ? "editorial@nursinguganda.com"
      : "support@nursinguganda.com";

    if (pool) {
      try {
        await sendBrandedEmail(pool, {
          to: destDesk,
          subject: `[Contact Desk · ${topic}] ${cleanName} (${cleanEmail})`,
          html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a;max-width:620px"><h2 style="margin:0 0 12px">New Contact Inquiry — Nursing Uganda</h2><p><strong>From:</strong> ${cleanName} &lt;${cleanEmail}&gt;<br/><strong>Department:</strong> ${topic}</p><div style="padding:14px 16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;white-space:pre-wrap">${message.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</div></div>`,
          text: `From: ${cleanName} <${cleanEmail}>\nDepartment: ${topic}\n\n${message}`,
          category: "transactional"
        });
      } catch {}
    }

    return res.json({
      ok: true,
      desk: destDesk
    });
  });

  // 1-Click HMAC-Signed Unsubscribe Link
  router.get("/unsubscribe", async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;
    const cleanEmail = normalizeEmail(req.query.email || "");
    const token = String(req.query.token || "").trim();
    const valid = Boolean(cleanEmail && verifyUnsubscribeToken(cleanEmail, token));

    if (!valid) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(403).send(`<!doctype html><html><body style="font-family:Poppins,sans-serif;background:#F7F9FA;padding:48px 16px;text-align:center;">
      <div style="max-width:460px;margin:auto;background:#fff;padding:32px;border-radius:8px;border:1px solid #d1d7dc;">
        <h2 style="color:#1C1D1F;margin-top:0;">Invalid Unsubscribe Link</h2>
        <p style="color:#6A6F73;">This unsubscribe signature is missing or invalid. Please use the Unsubscribe link from your latest Nursing Uganda email or sign in to update preferences.</p>
        <a href="https://nursinguganda.com/login" style="display:inline-block;margin-top:12px;padding:10px 20px;background:#0F2942;color:#fff;text-decoration:none;border-radius:4px;font-weight:700;">Sign In</a>
      </div>
    </body></html>`);
    }

    await pool.query("UPDATE email_subscribers SET subscribed = 0 WHERE email = ?", [cleanEmail]);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!doctype html><html><body style="font-family:Poppins,sans-serif;background:#F7F9FA;padding:48px 16px;text-align:center;">
      <div style="max-width:460px;margin:auto;background:#fff;padding:32px;border-radius:8px;border:1px solid #d1d7dc;">
        <h2 style="color:#1C1D1F;margin-top:0;">Unsubscribed</h2>
        <p style="color:#6A6F73;">${escapeHtml(cleanEmail)} has been unsubscribed from Nursing Uganda weekly study digests.</p>
        <a href="https://nursinguganda.com/" style="display:inline-block;margin-top:12px;padding:10px 20px;background:#A137F2;color:#fff;text-decoration:none;border-radius:4px;font-weight:700;">Return to Nursing Uganda</a>
      </div>
    </body></html>`);
  });

  // Privacy-Preserving First-Party Page Visit Analytics (with country & duration)
  const TZ_COUNTRY_MAP = {
    "Africa/Kampala": "UG",
    "Africa/Nairobi": "KE",
    "Africa/Dar_es_Salaam": "TZ",
    "Africa/Kigali": "RW",
    "Africa/Lagos": "NG",
    "Africa/Accra": "GH",
    "Africa/Johannesburg": "ZA",
    "Europe/London": "GB",
    "Asia/Dubai": "AE",
    "Asia/Riyadh": "SA",
    "Asia/Qatar": "QA",
    "Asia/Manila": "PH",
    "Asia/Kolkata": "IN",
    "Australia/Sydney": "AU",
    "Australia/Melbourne": "AU",
    "Australia/Adelaide": "AU",
    "America/Toronto": "CA",
    "America/Vancouver": "CA",
    "America/New_York": "US",
    "America/Chicago": "US",
    "America/Los_Angeles": "US"
  };

  function resolveVisitCountry(req, bodyTz = "") {
    const hdr =
      req.headers["cf-ipcountry"] ||
      req.headers["x-vercel-ip-country"] ||
      req.headers["x-country-code"] ||
      req.headers["x-geo-country"] ||
      "";
    const cleanHdr = String(hdr).trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cleanHdr) && cleanHdr !== "XX" && cleanHdr !== "T1") {
      return cleanHdr;
    }
    const tz = String(bodyTz || "").trim();
    if (TZ_COUNTRY_MAP[tz]) return TZ_COUNTRY_MAP[tz];
    const lang = String(req.headers["accept-language"] || "");
    const langMatch = lang.match(/^[a-z]{2}-([A-Z]{2})/);
    if (langMatch) return langMatch[1];
    return "";
  }

  const trackLimiter = rateLimit({ windowMs: 60 * 1000, max: 180, standardHeaders: true, legacyHeaders: false });
  router.post("/track", trackLimiter, async (req, res) => {
    const pool = await getPool().catch(() => null);
    if (!pool) return res.json({ ok: false });

    const rawPath = sanitizeText(req.body?.path || "/", 255);
    if (rawPath.startsWith("/admin") || rawPath.startsWith("/nodadmin")) return res.json({ ok: true });
    const cleanPath = rawPath.split("?")[0] || "/";
    const ua = String(req.headers["user-agent"] || "");
    const dayKey = new Date().toISOString().slice(0, 10);
    const visitorHash = crypto
      .createHmac("sha256", sessionSecret())
      .update(`${getClientIp(req)}|${ua}|${dayKey}`)
      .digest("hex")
      .slice(0, 32);

    if (req.body?.event === "duration") {
      const dur = Math.max(0, Math.min(3600, Math.round(Number(req.body?.durationSec || 0))));
      if (dur > 0) {
        try {
          await pool.query(
            `UPDATE page_visits
             SET duration_sec = GREATEST(duration_sec, ?)
             WHERE visitor_hash = ? AND path = ? AND visit_date = CURDATE()
             ORDER BY id DESC
             LIMIT 1`,
            [dur, visitorHash, cleanPath]
          );
        } catch {
          // non-fatal
        }
      }
      return res.json({ ok: true });
    }

    const referrer = sanitizeText(req.body?.referrer || "", 240);
    const deviceType = /mobile|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop";
    const country = resolveVisitCountry(req, req.body?.tz);

    try {
      await pool.query(
        "INSERT INTO page_visits (path, referrer, visitor_hash, device_type, country, visit_date) VALUES (?, ?, ?, ?, ?, CURDATE())",
        [cleanPath, referrer, visitorHash, deviceType, country]
      );
    } catch {
      // non-fatal
    }
    return res.json({ ok: true });
  });

  // Strict Owner-Only Admin Panel API
  const adminLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
  router.all("/admin", adminLimiter, async (req, res) => {
    const pool = await requireDb(res);
    if (!pool) return;

    const uid = getSessionUserId(req);
    if (!uid) {
      return res.status(401).json({ error: "Sign in required." });
    }
    const [uRows] = await pool.query(
      "SELECT id, name, email, email_verified FROM users WHERE id = ?",
      [uid]
    );
    const adminUser = uRows[0];
    const expectedAdmin = getAdminEmail();

    if (!adminUser || String(adminUser.email || "").toLowerCase() !== expectedAdmin || !adminUser.email_verified) {
      await recordSecurityEvent(pool, req, {
        userId: uid,
        email: adminUser?.email || "",
        eventType: "ADMIN_ACCESS_DENIED",
        severity: "critical",
        details: `Unauthorized /api/admin access attempt by ${adminUser?.email || uid}`,
        notifyAdmin: true
      });
      return res.status(403).json({ error: "Access denied. Admin privileges are strictly restricted to the site owner." });
    }

    const section = String(req.query.section || "overview");

    if (section === "overview") {
      const [[userStats]] = await pool.query(
        "SELECT COUNT(*) AS totalUsers, SUM(email_verified) AS verifiedUsers, SUM(auth_provider = 'google') AS googleUsers FROM users"
      );
      const [[subStats]] = await pool.query(
        "SELECT COUNT(*) AS totalSubscribers, SUM(subscribed) AS activeSubscribers FROM email_subscribers"
      );
      const [[visitStats]] = await pool.query(
        `SELECT
          COUNT(*) AS totalVisits,
          COUNT(DISTINCT visitor_hash) AS uniqueVisitors,
          SUM(visit_date = CURDATE()) AS visitsToday,
          COUNT(DISTINCT IF(visit_date = CURDATE(), visitor_hash, NULL)) AS uniqueToday
         FROM page_visits`
      );
      const [[payStats]] = await pool.query(
        "SELECT COUNT(*) AS totalOrders, COALESCE(SUM(amount_usd), 0) AS totalRevenueUsd FROM orders WHERE status = 'COMPLETED'"
      );
      const [dailyTrend] = await pool.query(
        `SELECT DATE_FORMAT(visit_date, '%Y-%m-%d') AS day, COUNT(*) AS visits, COUNT(DISTINCT visitor_hash) AS visitors
         FROM page_visits
         WHERE visit_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY visit_date
         ORDER BY visit_date ASC`
      );
      const [topPages] = await pool.query(
        `SELECT path, COUNT(*) AS visits, COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM page_visits
         WHERE visit_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
         GROUP BY path
         ORDER BY visits DESC
         LIMIT 12`
      );
      const emailCounts = await getTodayEmailCounts(pool);

      return res.json({
        adminEmail: adminUser.email,
        userStats,
        subStats,
        visitStats,
        payStats,
        dailyTrend,
        topPages,
        emailQuota: {
          digestToday: emailCounts.digestToday,
          digestLimit: DAILY_DIGEST_LIMIT,
          totalToday: emailCounts.totalToday,
          totalLimit: DAILY_TOTAL_EMAIL_LIMIT,
          hostingerMax: 100
        }
      });
    }

    if (section === "analytics") {
      const period = String(req.query.period || "7d").toLowerCase();
      let whereClause = "visit_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)";
      let trendSelect = "DATE_FORMAT(visit_date, '%Y-%m-%d') AS label, visit_date AS sortKey";
      let trendGroup = "visit_date";

      if (period === "24h") {
        whereClause = "created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)";
        trendSelect = "DATE_FORMAT(created_at, '%H:00') AS label, DATE_FORMAT(created_at, '%Y-%m-%d %H') AS sortKey";
        trendGroup = "sortKey, label";
      } else if (period === "30d") {
        whereClause = "visit_date >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)";
      } else if (period === "1y") {
        whereClause = "visit_date >= DATE_SUB(CURDATE(), INTERVAL 364 DAY)";
        trendSelect = "DATE_FORMAT(visit_date, '%Y-%m') AS label, DATE_FORMAT(visit_date, '%Y-%m') AS sortKey";
        trendGroup = "sortKey, label";
      } else if (period === "all") {
        whereClause = "1 = 1";
        trendSelect = "DATE_FORMAT(visit_date, '%Y-%m') AS label, DATE_FORMAT(visit_date, '%Y-%m') AS sortKey";
        trendGroup = "sortKey, label";
      }

      const [[agg]] = await pool.query(
        `SELECT
          COUNT(*) AS totalVisits,
          COUNT(DISTINCT visitor_hash) AS uniqueVisitors,
          SUM(device_type = 'mobile') AS mobileVisits,
          COALESCE(AVG(NULLIF(duration_sec, 0)), 0) AS avgRecordedDurationSec
         FROM page_visits
         WHERE ${whereClause}`
      );

      const [[sessionAgg]] = await pool.query(
        `SELECT
          COUNT(*) AS sessions,
          SUM(pvCount = 1) AS singlePageSessions,
          COALESCE(AVG(CASE WHEN pvCount > 1 THEN spanSec ELSE NULL END), 0) AS avgSessionSpanSec
         FROM (
           SELECT
             visitor_hash,
             COUNT(*) AS pvCount,
             TIMESTAMPDIFF(SECOND, MIN(created_at), MAX(created_at)) AS spanSec
           FROM page_visits
           WHERE ${whereClause}
           GROUP BY visitor_hash
         ) s`
      );

      const totalVisits = Number(agg?.totalVisits || 0);
      const uniqueVisitors = Number(agg?.uniqueVisitors || 0);
      const sessions = Number(sessionAgg?.sessions || 0);
      const singlePageSessions = Number(sessionAgg?.singlePageSessions || 0);
      const bounceRate = sessions > 0 ? Math.round((singlePageSessions / sessions) * 1000) / 10 : 0;
      const recordedAvg = Number(agg?.avgRecordedDurationSec || 0);
      const spanAvg = Number(sessionAgg?.avgSessionSpanSec || 0);
      const avgDurationSec = Math.round(recordedAvg > 0 ? recordedAvg : spanAvg);
      const pagesPerVisit = uniqueVisitors > 0 ? Math.round((totalVisits / uniqueVisitors) * 100) / 100 : 0;
      const mobileShare = totalVisits > 0 ? Math.round((Number(agg?.mobileVisits || 0) / totalVisits) * 1000) / 10 : 0;

      const [trend] = await pool.query(
        `SELECT ${trendSelect}, COUNT(*) AS visits, COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM page_visits
         WHERE ${whereClause}
         GROUP BY ${trendGroup}
         ORDER BY sortKey ASC`
      );

      const [topPages] = await pool.query(
        `SELECT
          path,
          COUNT(*) AS visits,
          COUNT(DISTINCT visitor_hash) AS uniqueVisitors,
          ROUND(COALESCE(AVG(NULLIF(duration_sec, 0)), 0)) AS avgDurationSec
         FROM page_visits
         WHERE ${whereClause}
         GROUP BY path
         ORDER BY visits DESC
         LIMIT 30`
      );

      const [countries] = await pool.query(
        `SELECT
          COALESCE(NULLIF(country, ''), 'Unknown') AS country,
          COUNT(*) AS visits,
          COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM page_visits
         WHERE ${whereClause}
         GROUP BY COALESCE(NULLIF(country, ''), 'Unknown')
         ORDER BY visits DESC
         LIMIT 20`
      );

      const [rawRefs] = await pool.query(
        `SELECT referrer, COUNT(*) AS visits, COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM page_visits
         WHERE ${whereClause}
         GROUP BY referrer
         ORDER BY visits DESC
         LIMIT 100`
      );

      const refMap = new Map();
      for (const r of rawRefs) {
        let source = "Direct / Bookmark";
        const ref = String(r.referrer || "").trim();
        if (ref) {
          try {
            source = new URL(ref).hostname.replace(/^www\./i, "") || ref;
          } catch {
            source = ref.slice(0, 60);
          }
        }
        const cur = refMap.get(source) || { source, visits: 0, uniqueVisitors: 0 };
        cur.visits += Number(r.visits || 0);
        cur.uniqueVisitors += Number(r.uniqueVisitors || 0);
        refMap.set(source, cur);
      }
      const referrers = [...refMap.values()].sort((a, b) => b.visits - a.visits).slice(0, 15);

      const [devices] = await pool.query(
        `SELECT device_type AS deviceType, COUNT(*) AS visits, COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM page_visits
         WHERE ${whereClause}
         GROUP BY device_type
         ORDER BY visits DESC`
      );

      const [recentVisits] = await pool.query(
        `SELECT id, path, referrer, country, device_type AS deviceType, duration_sec AS durationSec, created_at AS createdAt
         FROM page_visits
         WHERE ${whereClause}
         ORDER BY id DESC
         LIMIT 60`
      );

      return res.json({
        period,
        summary: {
          totalVisits,
          uniqueVisitors,
          bounceRate,
          avgDurationSec,
          pagesPerVisit,
          mobileShare
        },
        trend,
        topPages,
        countries,
        referrers,
        devices,
        recentVisits
      });
    }

    if (section === "users") {
      const [users] = await pool.query(
        `SELECT u.id, u.name, u.email, u.programme, u.email_verified AS emailVerified, u.auth_provider AS authProvider,
                u.last_login_at AS lastLoginAt, u.last_login_ip AS lastLoginIp, u.created_at AS createdAt,
                COUNT(e.id) AS enrollmentCount
         FROM users u
         LEFT JOIN enrollments e ON e.user_id = u.id
         GROUP BY u.id
         ORDER BY u.created_at DESC
         LIMIT 200`
      );
      return res.json({ users });
    }

    if (section === "payments") {
      const [orders] = await pool.query(
        `SELECT o.id, o.paypal_order_id AS paypalOrderId, o.payer_email AS payerEmail, o.amount_usd AS amountUsd,
                o.currency, o.status, o.items_json AS itemsJson, o.created_at AS createdAt, u.email AS userEmail, u.name AS userName
         FROM orders o
         LEFT JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC
         LIMIT 200`
      );
      return res.json({ orders });
    }

    if (section === "emails") {
      const [subscribers] = await pool.query(
        "SELECT id, email, name, source, topic_preference AS topicPreference, subscribed, last_digest_sent_at AS lastDigestSentAt, last_monthly_sent_ym AS lastMonthlySentYm, created_at AS createdAt FROM email_subscribers ORDER BY created_at DESC LIMIT 300"
      );
      const [campaigns] = await pool.query(
        "SELECT id, subject, topic_title AS topicTitle, summary, highlights_json AS highlightsJson, cta_url AS ctaUrl, active, created_at AS createdAt FROM digest_campaigns ORDER BY id DESC LIMIT 20"
      );
      const [retentionNudges] = await pool.query(
        "SELECT id, user_id AS userId, nudge_kind AS nudgeKind, milestone_days AS milestoneDays, target_key AS targetKey, recipient, subject, sent_at AS sentAt FROM user_lifecycle_nudges ORDER BY sent_at DESC LIMIT 50"
      );
      const emailCounts = await getTodayEmailCounts(pool);
      const currentMonth = getMonthlyNewsletterForDate(new Date());
      return res.json({
        subscribers,
        campaigns,
        retentionNudges,
        monthlySchedule: getTwelveMonthSchedule(new Date()),
        currentMonthYm: currentMonth.yearMonth,
        emailQuota: {
          digestToday: emailCounts.digestToday,
          digestLimit: DAILY_DIGEST_LIMIT,
          retentionToday: emailCounts.retentionToday,
          retentionLimit: DAILY_RETENTION_LIMIT,
          monthlyToday: emailCounts.monthlyToday,
          monthlyLimit: DAILY_MONTHLY_LIMIT,
          totalToday: emailCounts.totalToday,
          totalLimit: DAILY_TOTAL_EMAIL_LIMIT
        }
      });
    }

    if (section === "preview-email") {
      const tpl = String(req.query.template || "monthly").trim();
      const monthParam = Number(req.query.month || 0) || null;
      let preview = null;
      if (tpl === "monthly") {
        preview = buildMonthlyNewsletterEmail({ name: "Grace Namukasa", customMonth: monthParam });
      } else if (tpl.startsWith("course-stall-")) {
        const milestone = Number(tpl.split("-").pop()) || 10;
        preview = buildCourseStallEmail({
          name: "Grace Namukasa",
          email: "grace@nursinguganda.com",
          courseTitle: "Anatomy & Physiology l and First Aid",
          courseSlug: "certificate-in-nursing-anatomy-and-physiology-l-and-first-aid",
          courseThumb: "/assets/images/udemy/cover-anatomy-cardio.webp",
          pct: 46,
          completedCount: 6,
          totalLessons: 13,
          daysIdle: milestone,
          milestoneDays: milestone
        });
      } else if (tpl.startsWith("site-inactive-")) {
        const milestone = Number(tpl.split("-").pop()) || 10;
        preview = buildSiteInactivityEmail({
          name: "Grace Namukasa",
          email: "grace@nursinguganda.com",
          daysIdle: milestone,
          milestoneDays: milestone
        });
      } else if (tpl === "welcome") {
        preview = buildWelcomeVerificationEmail({ name: "Grace Namukasa", code: "482910", authProvider: "google" });
      } else if (tpl === "certificate") {
        preview = buildCertificateEmail({
          name: "Grace Namukasa",
          courseTitle: "Pharmacology I & Drug Administration",
          programmeLabel: "Certificate in Nursing",
          score: 26,
          totalQuestions: 30,
          pct: 87,
          certificateCode: "NU-2026-84192"
        });
      } else if (tpl === "quiz") {
        preview = buildQuizResultEmail({
          name: "Grace Namukasa",
          quizTitle: "Maternal & Newborn Care UNMEB Drill",
          score: 17,
          totalQuestions: 20,
          pct: 85,
          passed: true,
          attemptNumber: 1,
          reviewItems: [
            { question: "Primary drug for eclampsia seizure prophylaxis?", userAnswer: "Magnesium sulphate", correctAnswer: "Magnesium sulphate", isCorrect: true },
            { question: "First-line oxytocic dose in AMTSL?", userAnswer: "Oxytocin 10 IU IM", correctAnswer: "Oxytocin 10 IU IM", isCorrect: true }
          ]
        });
      } else {
        preview = buildWeeklyDigestEmail({
          name: "Grace Namukasa",
          email: "grace@nursinguganda.com",
          topicTitle: "This Week's Nursing & Midwifery Study Agenda",
          summary: "Stay exam-ready with our curated weekly clinical topic, Uganda MoH guideline updates, and free referenced study eBooks.",
          highlights: [
            "Anatomy & Physiology High-Yield Revision Notes (UNMEB Paper I)",
            "Uganda MoH Clinical Guidelines 2023 — Essential Drug Dosages",
            "Free Referenced Study eBooks — Download Offline PDFs"
          ]
        });
      }
      return res.json({ subject: preview.subject, html: preview.html });
    }

    if (section === "campaign" && req.method === "POST") {
      const subject = sanitizeText(req.body?.subject || "", 200);
      const topicTitle = sanitizeText(req.body?.topicTitle || "", 200);
      const summary = sanitizeText(req.body?.summary || "", 1000);
      const ctaUrl = sanitizeText(req.body?.ctaUrl || "https://nursinguganda.com/courses", 255);
      const highlights = Array.isArray(req.body?.highlights)
        ? req.body.highlights.map((h) => sanitizeText(h, 200)).filter(Boolean).slice(0, 6)
        : [];
      if (!subject || !topicTitle || !summary) {
        return res.status(400).json({ error: "Subject, topic title, and summary are required." });
      }
      await pool.query("UPDATE digest_campaigns SET active = 0");
      const [ins] = await pool.query(
        "INSERT INTO digest_campaigns (subject, topic_title, summary, highlights_json, cta_url, active) VALUES (?, ?, ?, ?, ?, 1)",
        [subject, topicTitle, summary, JSON.stringify(highlights), ctaUrl]
      );
      return res.json({ ok: true, id: ins.insertId });
    }

    if (section === "send-digest" && req.method === "POST") {
      const result = await runDailyDigestBatch(pool);
      await recordSecurityEvent(pool, req, {
        userId: adminUser.id,
        email: adminUser.email,
        eventType: "ADMIN_DIGEST_BATCH",
        severity: "info",
        details: `Manual digest batch run: sent=${result.sent}, skipped=${result.skipped}, remaining=${result.remainingDigestQuota}`
      });
      return res.json(result);
    }

    if (section === "send-retention" && req.method === "POST") {
      const result = await runDailyRetentionBatch(pool);
      await recordSecurityEvent(pool, req, {
        userId: adminUser.id,
        email: adminUser.email,
        eventType: "ADMIN_RETENTION_BATCH",
        severity: "info",
        details: `Retention batch: sent=${result.sent} (course=${result.courseStallSent}, site=${result.siteInactiveSent}), skipped=${result.skipped}`
      });
      return res.json(result);
    }

    if (section === "send-monthly" && req.method === "POST") {
      const customMonth = Number(req.body?.monthNumber || 0) || null;
      const result = await runMonthlyNewsletterBatch(pool, customMonth);
      await recordSecurityEvent(pool, req, {
        userId: adminUser.id,
        email: adminUser.email,
        eventType: "ADMIN_MONTHLY_NEWSLETTER",
        severity: "info",
        details: `Monthly dispatch (${result.yearMonth}): sent=${result.sent}, skipped=${result.skipped}`
      });
      return res.json(result);
    }

    if (section === "security") {
      const [events] = await pool.query(
        "SELECT id, user_id AS userId, email, event_type AS eventType, severity, ip_address AS ipAddress, details, alert_sent AS alertSent, created_at AS createdAt FROM security_events ORDER BY created_at DESC LIMIT 150"
      );
      return res.json({ events });
    }

    return res.status(400).json({ error: "Unknown admin section." });
  });

  // Daily Automated Lifecycle + Monthly Newsletter + Weekly Digest Scheduler (05:00 UTC daily under Hostinger 100/day cap)
  if (cron && !global.__nuDigestCronStarted) {
    global.__nuDigestCronStarted = true;
    cron.schedule("0 5 * * *", async () => {
      try {
        const pool = await getPool();
        if (pool) {
          const retRes = await runDailyRetentionBatch(pool);
          const monRes = await runMonthlyNewsletterBatch(pool);
          const digRes = await runDailyDigestBatch(pool);
          console.info("[Daily Email Cron]", { retRes, monRes, digRes });
        }
      } catch (err) {
        console.error("[Daily Email Cron Error]", err?.message || err);
      }
    });
  }

  return router;
}

module.exports = { createApiRouter };
