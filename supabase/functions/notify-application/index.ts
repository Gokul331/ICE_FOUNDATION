// Supabase Edge Function: branded confirmation emails (Resend) with attached
// application form PDF receipt (pdf-lib), plus WhatsApp notifications
// (Meta WhatsApp Business Cloud API) for student applications and contact enquiries.
//
// Supports two secure invocation modes:
//   1. Direct post-submission invoke from the frontend:
//      POST { action: "application", application_id: "APP-..." }
//      POST { action: "contact", reference_id: "MSG-..." }
//      Looks up the saved database row server-side using SUPABASE_SERVICE_ROLE_KEY
//      and atomically claims `confirmation_email_sent_at` and `whatsapp_sent_at`
//      independently so each submission sends at most one confirmation per channel.
//   2. Supabase Database Webhook on INSERT into public.applications or public.contact_messages
//      with header `x-webhook-secret: <WEBHOOK_SECRET>`.
//
// Server-side Edge Function secrets (configure via `supabase secrets set` or Dashboard):
//
//   Branding & URLs (optional):
//     SITE_URL                         (defaults to https://levelup-consultancy.org)
//     BRAND_NAME                       (defaults to LevelUp Consultancy)
//     SUPPORT_PHONE                    (defaults to +91 90033 24560)
//     SUPPORT_EMAIL                    (defaults to info@levelup-consultancy.org)
//
//   Email (Resend):
//     RESEND_API_KEY
//     STAFF_NOTIFICATION_EMAIL         (optional, recommended)
//     FROM_EMAIL                       (optional, defaults to LevelUp Consultancy)
//
//   WhatsApp (Meta WhatsApp Business Cloud API):
//     WHATSAPP_ACCESS_TOKEN            (permanent system user token)
//     WHATSAPP_PHONE_NUMBER_ID         (Meta WhatsApp Business phone number ID)
//     WHATSAPP_STAFF_NUMBER            (optional staff alert number, e.g. 919003324560)
//     WHATSAPP_API_VERSION             (optional, defaults to v21.0)
//     WHATSAPP_APP_TEMPLATE_NAME       (optional approved template for applications)
//     WHATSAPP_CONTACT_TEMPLATE_NAME   (optional approved template for contact enquiries)
//     WHATSAPP_TEMPLATE_LANG           (optional, defaults to en)
//
//   Webhooks & CORS:
//     WEBHOOK_SECRET                   (required only for Database Webhook mode)
//     ALLOWED_ORIGINS                  (optional comma-separated origin allowlist)
//
//   Auto-injected by Supabase:
//     SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "https://esm.sh/pdf-lib@1.17.1";

const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
const WEBHOOK_SECRET = (Deno.env.get("WEBHOOK_SECRET") ?? "").trim();
const STAFF_EMAIL = (Deno.env.get("STAFF_NOTIFICATION_EMAIL") ?? "").trim();
const BRAND_NAME = (Deno.env.get("BRAND_NAME") ?? "LevelUp Consultancy").trim() || "LevelUp Consultancy";
const SUPPORT_PHONE = (Deno.env.get("SUPPORT_PHONE") ?? "+91 90033 24560").trim() || "+91 90033 24560";
const SUPPORT_EMAIL = (Deno.env.get("SUPPORT_EMAIL") ?? "info@levelup-consultancy.org").trim() || "info@levelup-consultancy.org";
const FROM_EMAIL =
  (Deno.env.get("FROM_EMAIL") ?? "").trim() || `${BRAND_NAME} <noreply@levelup-consultancy.org>`;

function normalizeSiteUrl(raw: string): string {
  const fallback = "https://levelup-consultancy.org";
  try {
    const u = new URL((raw || fallback).trim());
    return u.protocol === "https:" ? u.origin : fallback;
  } catch {
    return fallback;
  }
}

const SITE_URL = normalizeSiteUrl(Deno.env.get("SITE_URL") ?? "");
const LOGO_URL = `${SITE_URL}/levelup-logo-horizontal.png`;

const WHATSAPP_ACCESS_TOKEN = (Deno.env.get("WHATSAPP_ACCESS_TOKEN") ?? "").trim();
const WHATSAPP_PHONE_NUMBER_ID = (Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? "").trim();
const WHATSAPP_STAFF_NUMBER = (Deno.env.get("WHATSAPP_STAFF_NUMBER") ?? "").trim();
const RAW_WA_VERSION = (Deno.env.get("WHATSAPP_API_VERSION") ?? "v21.0").trim();
const WHATSAPP_API_VERSION = /^v\d+\.\d+$/.test(RAW_WA_VERSION) ? RAW_WA_VERSION : "v21.0";
const WHATSAPP_APP_TEMPLATE_NAME = (Deno.env.get("WHATSAPP_APP_TEMPLATE_NAME") ?? "").trim();
const WHATSAPP_CONTACT_TEMPLATE_NAME = (Deno.env.get("WHATSAPP_CONTACT_TEMPLATE_NAME") ?? "").trim();
const WHATSAPP_TEMPLATE_LANG = (Deno.env.get("WHATSAPP_TEMPLATE_LANG") ?? "en").trim() || "en";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").trim();
const SUPABASE_SERVICE_ROLE_KEY = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();

const isEmailConfigured = Boolean(RESEND_API_KEY);
const isWhatsAppConfigured = Boolean(
  WHATSAPP_ACCESS_TOKEN && /^[0-9]{5,25}$/.test(WHATSAPP_PHONE_NUMBER_ID),
);

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-webhook-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (ALLOWED_ORIGINS.length > 0) {
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
  } else {
    headers["Access-Control-Allow-Origin"] = origin || "*";
  }
  return headers;
}

const esc = (v: unknown) =>
  String(v ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isValidEmail = (email: unknown): email is string =>
  typeof email === "string" &&
  email.length <= 254 &&
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

function normalizeWhatsAppPhone(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (/^[6-9][0-9]{9}$/.test(digits)) return `91${digits}`;
  if (/^91[6-9][0-9]{9}$/.test(digits)) return digits;
  if (/^[1-9][0-9]{10,14}$/.test(digits)) return digits;
  return null;
}

function constantTimeEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

// Keep PDF text strictly WinAnsi-safe for StandardFonts.Helvetica
function pdfSafe(value: unknown, fallback = "N/A"): string {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022|\u00B7/g, "|")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function formatReadableDate(value: unknown): string {
  if (!value) return "N/A";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return pdfSafe(value);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPercentage(value: unknown): string {
  if (value === null || value === undefined || value === "") return "N/A";
  return `${pdfSafe(value)}%`;
}

function titleCase(value: unknown): string {
  const s = pdfSafe(value, "");
  if (!s) return "N/A";
  return s.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["N/A"];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        line = word;
      } else {
        // Hard-wrap very long single tokens (e.g. emails)
        let remaining = word;
        while (remaining.length > 0) {
          let cut = remaining.length;
          while (cut > 1 && font.widthOfTextAtSize(remaining.slice(0, cut), size) > maxWidth) {
            cut--;
          }
          lines.push(remaining.slice(0, cut));
          remaining = remaining.slice(cut);
        }
        line = "";
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Brand colors matching LevelUp website
const HEX = {
  navy: "#081b2f",
  slateNavy: "#0e3447",
  blue: "#2459dc",
  gold: "#f0b429",
  bg: "#f6f8fb",
  surface: "#eef3ff",
  border: "#dbe3ef",
  text: "#0f172a",
  muted: "#475569",
  lightMuted: "#94a3b8",
  emeraldBg: "#ecfdf5",
  emeraldText: "#047857",
};

const PDF_COLORS = {
  navy: rgb(8 / 255, 27 / 255, 47 / 255),
  slateNavy: rgb(14 / 255, 52 / 255, 71 / 255),
  blue: rgb(36 / 255, 89 / 255, 220 / 255),
  gold: rgb(240 / 255, 180 / 255, 41 / 255),
  bg: rgb(246 / 255, 248 / 255, 251 / 255),
  altRow: rgb(248 / 255, 250 / 255, 252 / 255),
  border: rgb(219 / 255, 227 / 255, 239 / 255),
  text: rgb(15 / 255, 23 / 255, 42 / 255),
  muted: rgb(71 / 255, 85 / 255, 105 / 255),
  white: rgb(1, 1, 1),
  emeraldBg: rgb(236 / 255, 253 / 255, 245 / 255),
  emerald: rgb(4 / 255, 120 / 255, 87 / 255),
};

let cachedLogoBytes: Uint8Array | null | undefined;
async function loadLogoPngBytes(): Promise<Uint8Array | null> {
  if (cachedLogoBytes !== undefined) return cachedLogoBytes;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(LOGO_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      cachedLogoBytes = null;
      return null;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("png")) {
      cachedLogoBytes = null;
      return null;
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    cachedLogoBytes = buf.byteLength > 0 && buf.byteLength < 500_000 ? buf : null;
    return cachedLogoBytes;
  } catch {
    cachedLogoBytes = null;
    return null;
  }
}

async function generateApplicationPdf(a: Record<string, unknown>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 width
  const PAGE_H = 841.89; // A4 height
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const FOOTER_H = 44;

  const appId = pdfSafe(a.application_id, "APP-PENDING");
  const fullName = pdfSafe([a.first_name, a.last_name].filter(Boolean).join(" "), "Applicant");
  const submittedDate = formatReadableDate(a.created_at || new Date().toISOString());
  const collegeLoc = pdfSafe(
    [a.college_city, a.college_state].filter(Boolean).join(", "),
    "Tamil Nadu",
  );

  doc.setTitle(`Application Form - ${appId}`);
  doc.setAuthor(BRAND_NAME);
  doc.setSubject("Admission Application Receipt");

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);

  const drawFooter = (p: PDFPage, pageNum: number, totalPages: number) => {
    p.drawRectangle({
      x: 0,
      y: 0,
      width: PAGE_W,
      height: FOOTER_H,
      color: PDF_COLORS.navy,
    });
    p.drawRectangle({
      x: 0,
      y: FOOTER_H,
      width: PAGE_W,
      height: 2,
      color: PDF_COLORS.gold,
    });
    p.drawText(
      `${BRAND_NAME}  |  Puduchatram, Namakkal, Tamil Nadu  |  ${SUPPORT_PHONE} / +91 87786 35855  |  ${SUPPORT_EMAIL}`,
      {
        x: MARGIN,
        y: 19,
        size: 7.5,
        font: fontRegular,
        color: rgb(203 / 255, 213 / 255, 225 / 255),
      },
    );
    const pageLabel = `Ref: ${appId}  |  Page ${pageNum} of ${totalPages}`;
    const labelW = fontBold.widthOfTextAtSize(pageLabel, 7.5);
    p.drawText(pageLabel, {
      x: PAGE_W - MARGIN - labelW,
      y: 19,
      size: 7.5,
      font: fontBold,
      color: PDF_COLORS.gold,
    });
  };

  // Top dark navy header banner
  const HEADER_H = 92;
  page.drawRectangle({
    x: 0,
    y: PAGE_H - HEADER_H,
    width: PAGE_W,
    height: HEADER_H,
    color: PDF_COLORS.navy,
  });
  page.drawRectangle({
    x: 0,
    y: PAGE_H - HEADER_H - 4,
    width: PAGE_W,
    height: 4,
    color: PDF_COLORS.gold,
  });

  // Embedded LevelUp logo (fallback to clean wordmark if unavailable)
  const logoBytes = await loadLogoPngBytes();
  let drewLogo = false;
  if (logoBytes) {
    try {
      const logoImg = await doc.embedPng(logoBytes);
      const targetH = 44;
      const scale = targetH / logoImg.height;
      const targetW = Math.min(logoImg.width * scale, 180);
      const finalH = logoImg.height * (targetW / logoImg.width);
      page.drawImage(logoImg, {
        x: MARGIN,
        y: PAGE_H - HEADER_H / 2 - finalH / 2,
        width: targetW,
        height: finalH,
      });
      drewLogo = true;
    } catch {
      drewLogo = false;
    }
  }
  if (!drewLogo) {
    page.drawText("Level", {
      x: MARGIN,
      y: PAGE_H - 48,
      size: 24,
      font: fontBold,
      color: PDF_COLORS.white,
    });
    const levelW = fontBold.widthOfTextAtSize("Level", 24);
    page.drawText("Up", {
      x: MARGIN + levelW,
      y: PAGE_H - 48,
      size: 24,
      font: fontBold,
      color: PDF_COLORS.gold,
    });
    page.drawText("EDUCATION CONSULTANCY", {
      x: MARGIN,
      y: PAGE_H - 63,
      size: 8,
      font: fontBold,
      color: rgb(203 / 255, 213 / 255, 225 / 255),
    });
  }

  // Right side header title
  const rightTitle = "ADMISSION APPLICATION FORM";
  const rtW = fontBold.widthOfTextAtSize(rightTitle, 11);
  page.drawText(rightTitle, {
    x: PAGE_W - MARGIN - rtW,
    y: PAGE_H - 36,
    size: 11,
    font: fontBold,
    color: PDF_COLORS.gold,
  });
  const subTitle = "Official Submission Receipt";
  const stW = fontRegular.widthOfTextAtSize(subTitle, 8.5);
  page.drawText(subTitle, {
    x: PAGE_W - MARGIN - stW,
    y: PAGE_H - 50,
    size: 8.5,
    font: fontRegular,
    color: rgb(226 / 255, 232 / 255, 240 / 255),
  });
  const dateLine = `Submitted: ${submittedDate}`;
  const dtW = fontRegular.widthOfTextAtSize(dateLine, 8);
  page.drawText(dateLine, {
    x: PAGE_W - MARGIN - dtW,
    y: PAGE_H - 65,
    size: 8,
    font: fontRegular,
    color: rgb(148 / 255, 163 / 255, 184 / 255),
  });

  let y = PAGE_H - HEADER_H - 22;

  // Reference summary strip
  const STRIP_H = 44;
  page.drawRectangle({
    x: MARGIN,
    y: y - STRIP_H,
    width: CONTENT_W,
    height: STRIP_H,
    color: PDF_COLORS.bg,
    borderColor: PDF_COLORS.border,
    borderWidth: 1,
  });
  page.drawText("APPLICATION REFERENCE ID", {
    x: MARGIN + 14,
    y: y - 16,
    size: 7,
    font: fontBold,
    color: PDF_COLORS.muted,
  });
  page.drawText(appId, {
    x: MARGIN + 14,
    y: y - 33,
    size: 13,
    font: fontBold,
    color: PDF_COLORS.blue,
  });

  page.drawText("APPLICANT NAME", {
    x: MARGIN + 230,
    y: y - 16,
    size: 7,
    font: fontBold,
    color: PDF_COLORS.muted,
  });
  const headerName = wrapText(fullName, fontBold, 10.5, 180)[0];
  page.drawText(headerName, {
    x: MARGIN + 230,
    y: y - 32,
    size: 10.5,
    font: fontBold,
    color: PDF_COLORS.navy,
  });

  // Status badge pill
  const BADGE_W = 76;
  const BADGE_H = 20;
  page.drawRectangle({
    x: PAGE_W - MARGIN - BADGE_W - 12,
    y: y - STRIP_H / 2 - BADGE_H / 2,
    width: BADGE_W,
    height: BADGE_H,
    color: PDF_COLORS.emeraldBg,
    borderColor: PDF_COLORS.emerald,
    borderWidth: 0.75,
  });
  const badgeText = "RECEIVED";
  const bW = fontBold.widthOfTextAtSize(badgeText, 8);
  page.drawText(badgeText, {
    x: PAGE_W - MARGIN - 12 - BADGE_W / 2 - bW / 2,
    y: y - STRIP_H / 2 - 2.8,
    size: 8,
    font: fontBold,
    color: PDF_COLORS.emerald,
  });

  y -= STRIP_H + 16;

  const ensureSpace = (needed: number) => {
    if (y - needed < FOOTER_H + 22) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      // Compact continuation banner
      page.drawRectangle({
        x: 0,
        y: PAGE_H - 36,
        width: PAGE_W,
        height: 36,
        color: PDF_COLORS.navy,
      });
      page.drawRectangle({
        x: 0,
        y: PAGE_H - 38,
        width: PAGE_W,
        height: 2,
        color: PDF_COLORS.gold,
      });
      page.drawText(`${BRAND_NAME}  |  Admission Application (${appId})`, {
        x: MARGIN,
        y: PAGE_H - 22,
        size: 9,
        font: fontBold,
        color: PDF_COLORS.white,
      });
      y = PAGE_H - 58;
    }
  };

  type FieldRow = [string, string];
  const drawSection = (num: string, title: string, rows: FieldRow[]) => {
    const LABEL_W = 148;
    const VAL_W = CONTENT_W - LABEL_W - 24;
    const LINE_H = 12.5;
    const BAR_H = 22;

    ensureSpace(BAR_H + 28);

    // Section heading bar
    page.drawRectangle({
      x: MARGIN,
      y: y - BAR_H,
      width: CONTENT_W,
      height: BAR_H,
      color: PDF_COLORS.slateNavy,
    });
    page.drawRectangle({
      x: MARGIN,
      y: y - BAR_H,
      width: 4,
      height: BAR_H,
      color: PDF_COLORS.gold,
    });
    page.drawText(`${num}   ${title}`, {
      x: MARGIN + 12,
      y: y - 14.5,
      size: 8.5,
      font: fontBold,
      color: PDF_COLORS.white,
    });
    y -= BAR_H;

    rows.forEach(([label, value], idx) => {
      const wrapped = wrapText(pdfSafe(value), fontRegular, 9, VAL_W);
      const rowH = Math.max(21, wrapped.length * LINE_H + 9);
      ensureSpace(rowH + 6);

      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_W,
        height: rowH,
        color: idx % 2 === 1 ? PDF_COLORS.altRow : PDF_COLORS.white,
        borderColor: PDF_COLORS.border,
        borderWidth: 0.5,
      });

      page.drawText(label, {
        x: MARGIN + 12,
        y: y - 13.5,
        size: 8.5,
        font: fontBold,
        color: PDF_COLORS.muted,
      });

      wrapped.forEach((line, lineIdx) => {
        page.drawText(line, {
          x: MARGIN + LABEL_W + 12,
          y: y - 13.5 - lineIdx * LINE_H,
          size: 9,
          font: fontRegular,
          color: PDF_COLORS.text,
        });
      });

      y -= rowH;
    });

    y -= 14;
  };

  drawSection("01", "INSTITUTION & PROGRAMME", [
    ["College / Institution", pdfSafe(a.college_name)],
    ["Location", collegeLoc],
    ["Programme Category", pdfSafe(a.selected_category)],
    ["Degree Level", pdfSafe(a.selected_degree_type)],
    ["Course Specialisation", pdfSafe(a.course_name)],
    ["Department / Code", pdfSafe(a.department_name)],
    ["Referred By", pdfSafe(a.reference_name, "Direct")],
  ]);

  drawSection("02", "APPLICANT PERSONAL DETAILS", [
    ["Full Name", fullName],
    ["Gender", titleCase(a.gender)],
    ["Date of Birth", formatReadableDate(a.date_of_birth)],
    ["Mobile Number", pdfSafe(a.mobile_number)],
    ["Email Address", pdfSafe(a.email_id)],
    ["Community", pdfSafe(a.community)],
    ["Blood Group", pdfSafe(a.blood_group)],
    ["Aadhaar Verification", "Collected & securely encrypted (omitted from copy)"],
  ]);

  drawSection("03", "PARENT / GUARDIAN & ACADEMIC MARKS", [
    ["Father's Name", pdfSafe(a.father_name)],
    ["Father's Mobile", pdfSafe(a.father_mobile)],
    ["Mother's Name", pdfSafe(a.mother_name)],
    ["Mother's Mobile", pdfSafe(a.mother_mobile)],
    ["10th Marks (%)", formatPercentage(a.tenth_marks_percentage)],
    ["12th Marks (%)", formatPercentage(a.twelfth_marks_percentage)],
  ]);

  const addressCombined = [a.address_line1, a.address_line2].filter(Boolean).join(", ");
  drawSection("04", "RESIDENTIAL ADDRESS", [
    ["Street Address", pdfSafe(addressCombined)],
    ["City / District", pdfSafe(a.city)],
    ["Pincode", pdfSafe(a.pincode)],
  ]);

  // Declaration & next steps box
  const DECL_H = 58;
  ensureSpace(DECL_H + 16);
  page.drawRectangle({
    x: MARGIN,
    y: y - DECL_H,
    width: CONTENT_W,
    height: DECL_H,
    color: PDF_COLORS.bg,
    borderColor: PDF_COLORS.border,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: MARGIN,
    y: y - DECL_H,
    width: 3.5,
    height: DECL_H,
    color: PDF_COLORS.blue,
  });
  page.drawText("NEXT STEPS & DECLARATION", {
    x: MARGIN + 12,
    y: y - 14,
    size: 7.5,
    font: fontBold,
    color: PDF_COLORS.navy,
  });
  const declLines = wrapText(
    "This receipt confirms that your admission application has been recorded by LevelUp Consultancy. Keep your Application Reference ID handy when speaking with our admissions advisor or tracking your status online. Our team will contact you shortly regarding counselling and document verification.",
    fontRegular,
    7.8,
    CONTENT_W - 24,
  );
  declLines.slice(0, 3).forEach((ln, i) => {
    page.drawText(ln, {
      x: MARGIN + 12,
      y: y - 27 - i * 11,
      size: 7.8,
      font: fontRegular,
      color: PDF_COLORS.muted,
    });
  });

  // Draw footer on every page
  const pages = doc.getPages();
  pages.forEach((p, idx) => drawFooter(p, idx + 1, pages.length));

  return await doc.save();
}

function buildBrandedEmailShell({
  preheader,
  badge,
  heading,
  introHtml,
  referenceLabel,
  referenceId,
  statusLabel,
  rows,
  calloutHtml = "",
  ctaLabel = "",
  ctaUrl = "",
}: {
  preheader: string;
  badge: string;
  heading: string;
  introHtml: string;
  referenceLabel: string;
  referenceId: string;
  statusLabel?: string;
  rows: Array<[string, string]>;
  calloutHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const rowsHtml = rows
    .map(
      ([label, val], idx) => `
      <tr style="background:${idx % 2 === 1 ? "#f8fafc" : "#ffffff"};">
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:${HEX.muted};width:38%;vertical-align:top;">${esc(label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:${HEX.text};vertical-align:top;word-break:break-word;">${esc(val)}</td>
      </tr>`,
    )
    .join("");

  const safeCtaUrl = ctaUrl.startsWith("https://") ? ctaUrl : SITE_URL;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${esc(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${HEX.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${HEX.text};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${HEX.bg};padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${HEX.border};">
          <!-- Branded Header -->
          <tr>
            <td style="background:${HEX.navy};padding:22px 26px;border-bottom:4px solid ${HEX.gold};">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <img src="${esc(LOGO_URL)}" alt="${esc(BRAND_NAME)}" height="40" style="height:40px;width:auto;display:block;border:0;color:#ffffff;font-size:18px;font-weight:800;" />
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background:rgba(240,180,41,0.16);border:1px solid rgba(240,180,41,0.45);color:${HEX.gold};font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">${esc(badge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:26px;">
              <h1 style="margin:0 0 10px 0;font-size:21px;line-height:1.3;font-weight:800;color:${HEX.navy};">${esc(heading)}</h1>
              <div style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:${HEX.muted};">${introHtml}</div>

              <!-- Reference Banner -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${HEX.surface};border:1px solid #cbd9f6;border-radius:12px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${HEX.muted};margin-bottom:4px;">${esc(referenceLabel)}</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:16px;font-weight:800;color:${HEX.blue};">${esc(referenceId)}</div>
                  </td>
                  ${
                    statusLabel
                      ? `<td align="right" style="padding:14px 16px;vertical-align:middle;">
                          <span style="display:inline-block;padding:5px 11px;border-radius:999px;background:${HEX.emeraldBg};color:${HEX.emeraldText};border:1px solid #a7f3d0;font-size:11px;font-weight:700;letter-spacing:0.05em;">${esc(statusLabel)}</span>
                        </td>`
                      : ""
                  }
                </tr>
              </table>

              <!-- Structured Summary Table -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:separate;border-spacing:0;margin-bottom:18px;">
                ${rowsHtml}
              </table>

              ${calloutHtml}

              ${
                ctaLabel
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0 6px 0;">
                      <tr>
                        <td style="border-radius:999px;background:${HEX.slateNavy};">
                          <a href="${esc(safeCtaUrl)}" style="display:inline-block;padding:12px 24px;font-size:13px;font-weight:700;color:#ffffff;text-decoration:none;">${esc(ctaLabel)} &rarr;</a>
                        </td>
                      </tr>
                    </table>`
                  : ""
              }
            </td>
          </tr>

          <!-- Branded Footer -->
          <tr>
            <td style="background:${HEX.navy};padding:18px 26px;text-align:center;color:#cbd5e1;font-size:12px;line-height:1.6;">
              <div style="font-weight:700;color:#ffffff;margin-bottom:3px;">${esc(BRAND_NAME)}</div>
              <div>Puduchatram, Namakkal, Tamil Nadu &middot; <a href="tel:${esc(SUPPORT_PHONE.replace(/\s+/g, ""))}" style="color:${HEX.gold};text-decoration:none;">${esc(SUPPORT_PHONE)}</a> / <a href="tel:+918778635855" style="color:${HEX.gold};text-decoration:none;">+91 87786 35855</a> &middot; <a href="mailto:${esc(SUPPORT_EMAIL)}" style="color:${HEX.gold};text-decoration:none;">${esc(SUPPORT_EMAIL)}</a></div>
              <div style="font-size:11px;color:${HEX.lightMuted};margin-top:6px;">This is an automated confirmation email. Please keep your reference ID for future correspondence.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

interface EmailAttachment {
  filename: string;
  content: string;
}

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text: string,
  attachments: EmailAttachment[] = [],
) {
  if (!isValidEmail(to)) {
    throw new Error("Invalid recipient email address");
  }
  const payload: Record<string, unknown> = {
    from: FROM_EMAIL,
    to: [to],
    subject,
    html,
    text,
  };
  if (attachments.length > 0) {
    payload.attachments = attachments;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = String(body?.message || body?.name || "").slice(0, 140);
    throw new Error(`Resend HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
  }
}

async function sendWhatsAppMessage(
  toRaw: unknown,
  textBody: string,
  templateName = "",
  templateParams: string[] = [],
) {
  const to = normalizeWhatsAppPhone(toRaw);
  if (!to) {
    throw new Error("Invalid recipient WhatsApp number");
  }

  const endpoint = `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const body =
    templateName && /^[a-z0-9_]{2,64}$/.test(templateName)
      ? {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: WHATSAPP_TEMPLATE_LANG },
            components:
              templateParams.length > 0
                ? [
                    {
                      type: "body",
                      parameters: templateParams.map((val) => ({
                        type: "text",
                        text: String(val ?? "—").slice(0, 120),
                      })),
                    },
                  ]
                : undefined,
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: {
            preview_url: false,
            body: textBody.slice(0, 1500),
          },
        };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = String(body?.error?.message || "").slice(0, 140);
    throw new Error(`WhatsApp Cloud API HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
  }
}

async function dispatchApplicationEmails(a: Record<string, unknown>) {
  const results: string[] = [];
  const fullName = [a.first_name, a.last_name].filter(Boolean).join(" ") || "Applicant";
  const appId = String(a.application_id ?? "APP");
  let userEmailSent = false;

  // Generate styled A4 application PDF receipt (gracefully continues without PDF if generation ever fails)
  const attachments: EmailAttachment[] = [];
  try {
    const pdfBytes = await generateApplicationPdf(a);
    const safeFilenameId = appId.replace(/[^A-Za-z0-9_-]/g, "");
    attachments.push({
      filename: `LevelUp_Application_${safeFilenameId}.pdf`,
      content: uint8ToBase64(pdfBytes),
    });
    results.push("pdf:generated");
  } catch (err) {
    console.error("pdf generation failed:", err instanceof Error ? err.message : "error");
    results.push("pdf:failed");
  }

  const pdfAttached = attachments.length > 0;
  const pdfCallout = pdfAttached
    ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-left:4px solid ${HEX.gold};border-radius:10px;padding:12px 14px;font-size:12.5px;color:#78350f;line-height:1.5;">
         <strong style="color:${HEX.navy};">Application Form PDF Attached:</strong>
         Your formatted admission application receipt (<code>LevelUp_Application_${esc(appId)}.pdf</code>) is attached to this email. Please save it for counselling and verification.
       </div>`
    : "";

  // 1) Student confirmation email
  const studentHtml = buildBrandedEmailShell({
    preheader: `Your admission application ${appId} has been received by ${BRAND_NAME}.`,
    badge: "Application Receipt",
    heading: `Thank you, ${String(a.first_name || "Student")}!`,
    introHtml: `Your admission application has been successfully received by <strong>${esc(BRAND_NAME)}</strong>. Our admissions advisor will review your details and contact you shortly.`,
    referenceLabel: "Application Reference ID",
    referenceId: appId,
    statusLabel: "RECEIVED",
    rows: [
      ["Applicant Name", fullName],
      ["Institution", String(a.college_name || "—")],
      ["Course", String(a.course_name || "—")],
      ["Category / Degree", [a.selected_category, a.selected_degree_type].filter(Boolean).join(" • ") || "—"],
      ["Community", String(a.community || "—")],
      ["Mobile Number", String(a.mobile_number || "—")],
      ["Email Address", String(a.email_id || "—")],
    ],
    calloutHtml: pdfCallout,
    ctaLabel: "Track My Application",
    ctaUrl: `${SITE_URL}/my-applications`,
  });

  try {
    await sendEmail(
      String(a.email_id ?? ""),
      `Application Received - ${appId} | ${BRAND_NAME}`,
      studentHtml,
      `Dear ${String(a.first_name || "Student")},\n\nYour application has been received by ${BRAND_NAME}.\nApplication ID: ${appId}\nCollege: ${String(a.college_name ?? "")}\nCourse: ${String(a.course_name ?? "")}\n\n${pdfAttached ? "Your formatted application form PDF is attached.\n\n" : ""}Our team will contact you shortly.\n\n${BRAND_NAME}\n${SUPPORT_PHONE} | ${SUPPORT_EMAIL}`,
      attachments,
    );
    results.push("email:student:sent");
    userEmailSent = true;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "error";
    console.error("student email failed:", reason);
    results.push(`email:student:failed:${reason}`);
  }

  // 2) Staff alert email with the same PDF attached (never includes Aadhaar number)
  if (STAFF_EMAIL && isValidEmail(STAFF_EMAIL)) {
    const staffHtml = buildBrandedEmailShell({
      preheader: `New application ${appId} submitted by ${fullName}.`,
      badge: "Staff Alert",
      heading: `New Application: ${fullName}`,
      introHtml: `A student has just submitted a new admission application through the website.${pdfAttached ? " The formatted PDF receipt is attached below." : ""}`,
      referenceLabel: "Application Reference ID",
      referenceId: appId,
      statusLabel: "NEW",
      rows: [
        ["Applicant Name", fullName],
        ["Mobile Number", String(a.mobile_number || "—")],
        ["Email Address", String(a.email_id || "—")],
        ["Institution", String(a.college_name || "—")],
        ["Course", String(a.course_name || "—")],
        ["Category / Degree", [a.selected_category, a.selected_degree_type].filter(Boolean).join(" • ") || "—"],
        ["Community", String(a.community || "—")],
        ["10th / 12th Marks", `${a.tenth_marks_percentage ?? "—"}% / ${a.twelfth_marks_percentage ?? "—"}%`],
        ["Referred By", String(a.reference_name || "Direct")],
      ],
      calloutHtml: `<div style="font-size:12px;color:${HEX.muted};">Open the <strong>applications</strong> table in your Supabase Dashboard for full records.</div>`,
      ctaLabel: "Open Website",
      ctaUrl: SITE_URL,
    });

    try {
      await sendEmail(
        STAFF_EMAIL,
        `New Application ${appId}: ${fullName}`,
        staffHtml,
        `New application ${appId}\nName: ${fullName}\nMobile: ${String(a.mobile_number ?? "")}\nEmail: ${String(a.email_id ?? "")}\nCollege: ${String(a.college_name ?? "")}\nCourse: ${String(a.course_name ?? "")}`,
        attachments,
      );
      results.push("email:staff:sent");
    } catch (err) {
      const reason = err instanceof Error ? err.message : "error";
      console.error("staff email failed:", reason);
      results.push(`email:staff:failed:${reason}`);
    }
  }

  return { results, userEmailSent };
}

async function dispatchApplicationWhatsApp(a: Record<string, unknown>) {
  const results: string[] = [];
  const fullName = [a.first_name, a.last_name].filter(Boolean).join(" ") || "Applicant";
  let userWhatsAppSent = false;

  // Never include Aadhaar number in WhatsApp messages
  const studentMsg =
    `Hi ${String(a.first_name || "Student")}, your ${BRAND_NAME} application has been received.\n\n` +
    `Application ID: ${String(a.application_id ?? "")}\n` +
    `College: ${String(a.college_name ?? "")}\n` +
    `Course: ${String(a.course_name ?? "")}\n\n` +
    `Our admissions team will contact you shortly.`;

  try {
    await sendWhatsAppMessage(
      a.mobile_number,
      studentMsg,
      WHATSAPP_APP_TEMPLATE_NAME,
      [
        String(a.first_name || "Student"),
        String(a.application_id ?? ""),
        String(a.college_name ?? ""),
        String(a.course_name ?? ""),
      ],
    );
    results.push("whatsapp:student:sent");
    userWhatsAppSent = true;
  } catch (err) {
    console.error("student whatsapp failed:", err instanceof Error ? err.message : "error");
    results.push("whatsapp:student:failed");
  }

  if (WHATSAPP_STAFF_NUMBER) {
    const staffMsg =
      `New Application: ${String(a.application_id ?? "")}\n` +
      `Name: ${fullName}\n` +
      `Mobile: ${String(a.mobile_number ?? "")}\n` +
      `College: ${String(a.college_name ?? "")}\n` +
      `Course: ${String(a.course_name ?? "")}`;
    try {
      await sendWhatsAppMessage(WHATSAPP_STAFF_NUMBER, staffMsg);
      results.push("whatsapp:staff:sent");
    } catch (err) {
      console.error("staff whatsapp failed:", err instanceof Error ? err.message : "error");
      results.push("whatsapp:staff:failed");
    }
  }

  return { results, userWhatsAppSent };
}

async function dispatchContactEmails(m: Record<string, unknown>) {
  const results: string[] = [];
  const refId = String(m.reference_id ?? "MSG");
  let userEmailSent = false;

  const senderHtml = buildBrandedEmailShell({
    preheader: `We received your enquiry (${refId}) and will reply within 24 hours.`,
    badge: "Enquiry Receipt",
    heading: `Thanks for reaching out, ${String(m.full_name || "there")}!`,
    introHtml: `We have received your message at <strong>${esc(BRAND_NAME)}</strong>. A counselor will get back to you within 24 hours on business days.`,
    referenceLabel: "Enquiry Reference ID",
    referenceId: refId,
    statusLabel: "RECEIVED",
    rows: [
      ["Full Name", String(m.full_name || "—")],
      ["Phone", String(m.phone || "—")],
      ["Email", String(m.email || "—")],
      ["Subject", String(m.subject || "—")],
      ["Message", String(m.message || "—")],
    ],
    ctaLabel: "Visit Our Website",
    ctaUrl: SITE_URL,
  });

  try {
    await sendEmail(
      String(m.email ?? ""),
      `Enquiry Received - ${refId} | ${BRAND_NAME}`,
      senderHtml,
      `Dear ${String(m.full_name || "Student")},\n\nThank you for contacting ${BRAND_NAME}.\nReference ID: ${refId}\nSubject: ${String(m.subject ?? "")}\n\nWe will reply within 24 hours on business days.\n\n${BRAND_NAME}\n${SUPPORT_PHONE} | ${SUPPORT_EMAIL}`,
    );
    results.push("email:sender:sent");
    userEmailSent = true;
  } catch (err) {
    console.error("contact confirmation email failed:", err instanceof Error ? err.message : "error");
    results.push("email:sender:failed");
  }

  if (STAFF_EMAIL && isValidEmail(STAFF_EMAIL)) {
    const staffHtml = buildBrandedEmailShell({
      preheader: `New contact enquiry ${refId} from ${String(m.full_name ?? "")}.`,
      badge: "Staff Alert",
      heading: `New Contact Enquiry: ${String(m.subject || "General")}`,
      introHtml: `A visitor submitted an enquiry through the Contact page.`,
      referenceLabel: "Enquiry Reference ID",
      referenceId: refId,
      statusLabel: "NEW",
      rows: [
        ["Name", String(m.full_name || "—")],
        ["Phone", String(m.phone || "—")],
        ["Email", String(m.email || "—")],
        ["Subject", String(m.subject || "—")],
        ["Message", String(m.message || "—")],
      ],
      calloutHtml: `<div style="font-size:12px;color:${HEX.muted};">Open the <strong>contact_messages</strong> table in Supabase to respond and update status.</div>`,
    });

    try {
      await sendEmail(
        STAFF_EMAIL,
        `New Contact Enquiry ${refId}: ${String(m.subject ?? "")}`,
        staffHtml,
        `New contact enquiry ${refId}\nName: ${String(m.full_name ?? "")}\nPhone: ${String(m.phone ?? "")}\nEmail: ${String(m.email ?? "")}\nSubject: ${String(m.subject ?? "")}\nMessage: ${String(m.message ?? "")}`,
      );
      results.push("email:staff:sent");
    } catch (err) {
      console.error("contact staff email failed:", err instanceof Error ? err.message : "error");
      results.push("email:staff:failed");
    }
  }

  return { results, userEmailSent };
}

async function dispatchContactWhatsApp(m: Record<string, unknown>) {
  const results: string[] = [];
  let userWhatsAppSent = false;

  const senderMsg =
    `Hi ${String(m.full_name || "there")}, thank you for contacting ${BRAND_NAME}!\n\n` +
    `Reference ID: ${String(m.reference_id ?? "")}\n` +
    `Subject: ${String(m.subject ?? "")}\n\n` +
    `A counselor will reply within 24 hours on business days.`;

  try {
    await sendWhatsAppMessage(
      m.phone,
      senderMsg,
      WHATSAPP_CONTACT_TEMPLATE_NAME,
      [
        String(m.full_name || "there"),
        String(m.reference_id ?? ""),
        String(m.subject ?? ""),
      ],
    );
    results.push("whatsapp:sender:sent");
    userWhatsAppSent = true;
  } catch (err) {
    console.error("contact sender whatsapp failed:", err instanceof Error ? err.message : "error");
    results.push("whatsapp:sender:failed");
  }

  if (WHATSAPP_STAFF_NUMBER) {
    const staffMsg =
      `New Contact Enquiry: ${String(m.reference_id ?? "")}\n` +
      `Name: ${String(m.full_name ?? "")}\n` +
      `Phone: ${String(m.phone ?? "")}\n` +
      `Subject: ${String(m.subject ?? "")}\n` +
      `Message: ${String(m.message ?? "").slice(0, 400)}`;
    try {
      await sendWhatsAppMessage(WHATSAPP_STAFF_NUMBER, staffMsg);
      results.push("whatsapp:staff:sent");
    } catch (err) {
      console.error("contact staff whatsapp failed:", err instanceof Error ? err.message : "error");
      results.push("whatsapp:staff:failed");
    }
  }

  return { results, userWhatsAppSent };
}

function getAdminClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Excludes aadhar_number and staff_notes intentionally for privacy
const APPLICATION_SELECT_COLS = [
  "application_id",
  "created_at",
  "first_name",
  "last_name",
  "gender",
  "date_of_birth",
  "mobile_number",
  "email_id",
  "blood_group",
  "community",
  "father_name",
  "father_mobile",
  "mother_name",
  "mother_mobile",
  "address_line1",
  "address_line2",
  "city",
  "pincode",
  "tenth_marks_percentage",
  "twelfth_marks_percentage",
  "reference_name",
  "college_name",
  "college_city",
  "college_state",
  "course_name",
  "department_name",
  "selected_category",
  "selected_degree_type",
].join(", ");

async function processRecordNotifications(
  admin: ReturnType<typeof createClient> | null,
  table: "applications" | "contact_messages",
  idColumn: "application_id" | "reference_id",
  recordId: string,
  fallbackRecord: Record<string, unknown> | null,
) {
  const selectCols =
    table === "applications"
      ? APPLICATION_SELECT_COLS
      : "reference_id, full_name, phone, email, subject, message";

  const results: string[] = [];
  let emailSent = false;
  let emailAlreadySent = false;
  let whatsappSent = false;
  let whatsappAlreadySent = false;
  let recordFound = Boolean(fallbackRecord);

  // Channel 1: Email (Resend + attached PDF for applications)
  if (isEmailConfigured) {
    let row = fallbackRecord;
    let shouldSend = true;

    if (admin) {
      const { data: claimed, error: claimErr } = await admin
        .from(table)
        .update({ confirmation_email_sent_at: new Date().toISOString() })
        .eq(idColumn, recordId)
        .is("confirmation_email_sent_at", null)
        .select(selectCols)
        .maybeSingle();

      if (claimErr) {
        console.error("email claim db_error:", claimErr.message);
        results.push(`email:db_error:${claimErr.code || "unknown"}`);
        shouldSend = false;
      } else if (!claimed) {
        const { data: existing } = await admin
          .from(table)
          .select("confirmation_email_sent_at")
          .eq(idColumn, recordId)
          .maybeSingle();
        if (existing?.confirmation_email_sent_at) {
          emailSent = true;
          emailAlreadySent = true;
          recordFound = true;
          results.push("email:already_sent");
        }
        shouldSend = false;
      } else {
        row = claimed as Record<string, unknown>;
        recordFound = true;
      }
    }

    if (shouldSend && row) {
      const outcome =
        table === "applications"
          ? await dispatchApplicationEmails(row)
          : await dispatchContactEmails(row);
      results.push(...outcome.results);
      emailSent = outcome.userEmailSent;
      if (admin && !outcome.userEmailSent) {
        await admin
          .from(table)
          .update({ confirmation_email_sent_at: null })
          .eq(idColumn, recordId);
      }
    }
  } else {
    results.push("email:not_configured");
  }

  // Channel 2: WhatsApp (Meta WhatsApp Cloud API)
  if (isWhatsAppConfigured) {
    let row = fallbackRecord;
    let shouldSend = true;

    if (admin) {
      const { data: claimed, error: claimErr } = await admin
        .from(table)
        .update({ whatsapp_sent_at: new Date().toISOString() })
        .eq(idColumn, recordId)
        .is("whatsapp_sent_at", null)
        .select(selectCols)
        .maybeSingle();

      if (claimErr) {
        console.error("whatsapp claim db_error:", claimErr.message);
        results.push(`whatsapp:db_error:${claimErr.code || "unknown"}`);
        shouldSend = false;
      } else if (!claimed) {
        const { data: existing } = await admin
          .from(table)
          .select("whatsapp_sent_at")
          .eq(idColumn, recordId)
          .maybeSingle();
        if (existing?.whatsapp_sent_at) {
          whatsappSent = true;
          whatsappAlreadySent = true;
          recordFound = true;
          results.push("whatsapp:already_sent");
        }
        shouldSend = false;
      } else {
        row = claimed as Record<string, unknown>;
        recordFound = true;
      }
    }

    if (shouldSend && row) {
      const outcome =
        table === "applications"
          ? await dispatchApplicationWhatsApp(row)
          : await dispatchContactWhatsApp(row);
      results.push(...outcome.results);
      whatsappSent = outcome.userWhatsAppSent;
      if (admin && !outcome.userWhatsAppSent) {
        await admin
          .from(table)
          .update({ whatsapp_sent_at: null })
          .eq(idColumn, recordId);
      }
    }
  } else {
    results.push("whatsapp:not_configured");
  }

  return {
    recordFound,
    sent: emailSent,
    alreadySent: emailAlreadySent,
    emailConfigured: isEmailConfigured,
    whatsappSent,
    whatsappAlreadySent,
    whatsappConfigured: isWhatsAppConfigured,
    results,
  };
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }
  if (!isEmailConfigured && !isWhatsAppConfigured) {
    return jsonResponse(
      {
        sent: false,
        emailConfigured: false,
        whatsappSent: false,
        whatsappConfigured: false,
        error: "Neither RESEND_API_KEY nor WhatsApp Cloud API secrets are configured",
      },
      503,
      corsHeaders,
    );
  }

  const payload = await req.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return jsonResponse({ sent: false, error: "Invalid request payload" }, 400, corsHeaders);
  }

  const admin = getAdminClient();

  // Mode 1: Database Webhook (requires matching x-webhook-secret)
  const webhookHeader = req.headers.get("x-webhook-secret") ?? "";
  if (payload.type === "INSERT" && payload.table && payload.record) {
    if (!WEBHOOK_SECRET || !constantTimeEquals(webhookHeader, WEBHOOK_SECRET)) {
      return jsonResponse({ error: "Unauthorized" }, 401, corsHeaders);
    }

    if (payload.table === "applications") {
      const appId = String(payload.record.application_id ?? "").trim();
      const outcome = await processRecordNotifications(
        admin,
        "applications",
        "application_id",
        appId,
        payload.record as Record<string, unknown>,
      );
      return jsonResponse(outcome, 200, corsHeaders);
    }

    if (payload.table === "contact_messages") {
      const refId = String(payload.record.reference_id ?? "").trim();
      const outcome = await processRecordNotifications(
        admin,
        "contact_messages",
        "reference_id",
        refId,
        payload.record as Record<string, unknown>,
      );
      return jsonResponse(outcome, 200, corsHeaders);
    }

    return jsonResponse({ results: ["ignored"] }, 200, corsHeaders);
  }

  // Mode 2: Direct post-submission invoke from frontend (strict ID lookup, atomic once-only send)
  if (!admin) {
    return jsonResponse(
      { sent: false, error: "Supabase service client not configured" },
      503,
      corsHeaders,
    );
  }

  if (payload.action === "application") {
    const applicationId = String(payload.application_id ?? "").trim();
    if (!/^APP-[A-Z0-9-]{6,40}$/.test(applicationId)) {
      return jsonResponse({ sent: false, error: "Invalid application reference" }, 400, corsHeaders);
    }

    const outcome = await processRecordNotifications(
      admin,
      "applications",
      "application_id",
      applicationId,
      null,
    );
    if (!outcome.recordFound) {
      return jsonResponse({ sent: false, error: "Application not found" }, 404, corsHeaders);
    }
    return jsonResponse(outcome, 200, corsHeaders);
  }

  if (payload.action === "contact") {
    const referenceId = String(payload.reference_id ?? "").trim();
    if (!/^MSG-[A-Z0-9-]{6,40}$/.test(referenceId)) {
      return jsonResponse({ sent: false, error: "Invalid enquiry reference" }, 400, corsHeaders);
    }

    const outcome = await processRecordNotifications(
      admin,
      "contact_messages",
      "reference_id",
      referenceId,
      null,
    );
    if (!outcome.recordFound) {
      return jsonResponse({ sent: false, error: "Enquiry not found" }, 404, corsHeaders);
    }
    return jsonResponse(outcome, 200, corsHeaders);
  }

  return jsonResponse({ sent: false, error: "Unsupported action" }, 400, corsHeaders);
});
