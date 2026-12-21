// Supabase Edge Function: student-email-otp
// Sends a 6-digit Email OTP (5-minute expiration) ONLY to email addresses that
// already have at least one submitted application in public.applications.
// Emails are sent via Resend from `info@levelup-consultancy.org` using a neat
// branded LevelUp Consultancy HTML + plain-text template.
//
// Endpoints (POST JSON):
//   1. { action: "request", email: "student@example.com", name?: "Full Name" }
//      - Verifies email exists in public.applications (404 otherwise)
//      - Blocks staff_users accounts (must sign in via /admin password login)
//      - Enforces 45s cooldown & 5 codes/hour rate limit per email
//      - Stores salted SHA-256 hash in public.email_otp_codes (5 min expiry)
//      - Sends branded HTML + plain-text email via Resend
//
//   2. { action: "verify", email: "student@example.com", code: "123456" }
//      - Validates latest unconsumed, unexpired code (max 5 wrong attempts)
//      - Constant-time hash comparison
//      - Marks code consumed and mints a real Supabase Auth session via
//        admin.auth.admin.generateLink({ type: "magiclink" }) + verifyOtp()
//
// Required project secrets:
//   RESEND_API_KEY
//
// Optional project secrets:
//   OTP_FROM_EMAIL    (defaults to "LevelUp Consultancy <info@levelup-consultancy.org>")
//   SUPPORT_EMAIL     (defaults to "info@levelup-consultancy.org")
//   SUPPORT_PHONE     (defaults to "+91 90033 24560")
//   BRAND_NAME        (defaults to "LevelUp Consultancy")
//   SITE_URL          (defaults to "https://levelup-consultancy.org")
//   ALLOWED_ORIGINS   (comma-separated origin allowlist)
//
// Auto-injected by Supabase:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
const BRAND_NAME = (Deno.env.get("BRAND_NAME") ?? "LevelUp Consultancy").trim() || "LevelUp Consultancy";
const SUPPORT_EMAIL = (Deno.env.get("SUPPORT_EMAIL") ?? "info@levelup-consultancy.org").trim() || "info@levelup-consultancy.org";
const SUPPORT_PHONE = (Deno.env.get("SUPPORT_PHONE") ?? "+91 90033 24560").trim() || "+91 90033 24560";
const SECONDARY_PHONE = "+91 87786 35855";
const OFFICE_ADDRESS = "Puduchatram, Namakkal, Tamil Nadu";
const OTP_FROM_EMAIL =
  (Deno.env.get("OTP_FROM_EMAIL") ?? "").trim() || `${BRAND_NAME} <info@levelup-consultancy.org>`;

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").trim();
const SUPABASE_ANON_KEY = (Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim();
const SUPABASE_SERVICE_ROLE_KEY = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();

const OTP_TTL_SECONDS = 300; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 45;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_VERIFY_ATTEMPTS = 5;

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

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return null;
  }
  return email;
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  // Rejection sampling prevents modulo bias across 000000..999999
  const maxUnbiased = 4_294_000_000;
  let value = 0;
  do {
    crypto.getRandomValues(arr);
    value = arr[0];
  } while (value >= maxUnbiased);
  return String(value % 1_000_000).padStart(6, "0");
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashOtp(salt: string, email: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${email}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function formatExpiryIST(date: Date): string {
  try {
    return (
      date.toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).toUpperCase() + " IST"
    );
  } catch {
    return "5 minutes from now";
  }
}

function buildOtpEmailTemplate(params: {
  studentName: string;
  otp: string;
  expiresAt: Date;
}): { subject: string; html: string; text: string } {
  const name = (params.studentName || "Student").trim();
  const safeName = esc(name);
  const safeBrand = esc(BRAND_NAME);
  const safeOtp = esc(params.otp);
  const expiryLabel = formatExpiryIST(params.expiresAt);
  const safeExpiry = esc(expiryLabel);
  const safeSupportEmail = esc(SUPPORT_EMAIL);
  const safeSupportPhone = esc(SUPPORT_PHONE);
  const safeSecondaryPhone = esc(SECONDARY_PHONE);
  const safeAddress = esc(OFFICE_ADDRESS);
  const safeSiteUrl = esc(SITE_URL);
  const safeLogoUrl = esc(LOGO_URL);
  const year = new Date().getUTCFullYear();

  const subject = `${params.otp} is your ${BRAND_NAME} login code`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
  <!-- Hidden inbox preheader -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    Your ${safeBrand} one-time login code is ${safeOtp}. Valid for 5 minutes (expires at ${safeExpiry}).
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f6fa;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 16px 36px -14px rgba(8,27,47,0.16);">
          <!-- Navy Brand Header -->
          <tr>
            <td style="background-color:#081b2f;padding:24px 32px;text-align:center;">
              <img
                src="${safeLogoUrl}"
                alt="${safeBrand}"
                height="40"
                style="display:inline-block;height:40px;width:auto;max-width:240px;border:0;outline:none;text-decoration:none;color:#f0b429;font-size:20px;font-weight:800;"
              />
              <p style="margin:8px 0 0 0;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#93c5fd;">
                Student Admission Portal
              </p>
            </td>
          </tr>

          <!-- Gold Accent Strip -->
          <tr>
            <td style="background-color:#f0b429;height:4px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding:36px 32px 28px 32px;">
              <p style="margin:0 0 10px 0;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#2459dc;">
                One-Time Verification Code
              </p>
              <h1 style="margin:0 0 16px 0;font-size:24px;line-height:1.25;font-weight:800;color:#081b2f;">
                Hello ${safeName},
              </h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#334155;">
                We received a request to sign in to your <strong>${safeBrand}</strong> student portal and view your submitted admission applications. Use the 6-digit verification code below to complete your login:
              </p>

              <!-- OTP Display Box -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 22px 0;">
                <tr>
                  <td align="center" style="background-color:#eef3ff;border:2px solid #2459dc;border-radius:16px;padding:24px 16px;">
                    <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.6px;color:#2459dc;">
                      Your Login OTP
                    </p>
                    <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:38px;line-height:1.1;font-weight:800;letter-spacing:10px;color:#081b2f;padding-left:10px;">
                      ${safeOtp}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- 5-Minute Expiry Notice -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center">
                    <span style="display:inline-block;background-color:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-size:12px;font-weight:700;padding:8px 16px;border-radius:999px;">
                      &#9201;&nbsp; Valid for 5 minutes &middot; Expires at ${safeExpiry}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Divider -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px 0;">
                <tr>
                  <td style="border-top:1px solid #e2e8f0;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Security Callout -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fafc;border-left:4px solid #0e3447;border-radius:8px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.55;color:#475569;">
                    <strong style="color:#081b2f;">Security tip:</strong> Never share this code with anyone, including staff claiming to call from ${safeBrand}. If you did not request this sign-in, you can safely ignore this email.
                  </td>
                </tr>
              </table>

              <!-- Portal Link -->
              <p style="margin:22px 0 0 0;font-size:13px;line-height:1.5;color:#64748b;text-align:center;">
                Need help? Reply to this email at
                <a href="mailto:${safeSupportEmail}" style="color:#2459dc;font-weight:600;text-decoration:none;">${safeSupportEmail}</a>
                or call us at
                <a href="tel:${safeSupportPhone.replace(/[^+\d]/g, "")}" style="color:#081b2f;font-weight:600;text-decoration:none;">${safeSupportPhone}</a>.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#081b2f;padding:22px 32px;text-align:center;color:#cbd5e1;">
              <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#ffffff;">
                ${safeBrand}
              </p>
              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#cbd5e1;">
                ${safeAddress}
              </p>
              <p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#94a3b8;">
                ${safeSupportPhone} &nbsp;|&nbsp; ${safeSecondaryPhone} &nbsp;|&nbsp;
                <a href="${safeSiteUrl}" style="color:#f0b429;text-decoration:none;font-weight:600;">levelup-consultancy.org</a>
              </p>
              <p style="margin:0;font-size:11px;color:#64748b;">
                &copy; ${year} ${safeBrand}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${BRAND_NAME} — Student Admission Portal`,
    ``,
    `Hello ${name},`,
    ``,
    `Your one-time login verification code is: ${params.otp}`,
    ``,
    `This code is valid for 5 minutes (expires at ${expiryLabel}).`,
    ``,
    `Security tip: Never share this code with anyone. If you did not request this login, you can safely ignore this email.`,
    ``,
    `Need help? Contact us:`,
    `Email: ${SUPPORT_EMAIL}`,
    `Phone: ${SUPPORT_PHONE} | ${SECONDARY_PHONE}`,
    `Address: ${OFFICE_ADDRESS}`,
    `Website: ${SITE_URL}`,
  ].join("\n");

  return { subject, html, text };
}

function getAdminClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getAnonClient() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function sendResendEmail(to: string, subject: string, html: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OTP_FROM_EMAIL,
      reply_to: SUPPORT_EMAIL,
      to: [to],
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    let message = `Resend HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText);
      if (typeof parsed?.message === "string" && parsed.message.trim()) {
        message = parsed.message.trim();
      }
    } catch {
      // keep generic status error
    }
    throw new Error(message);
  }
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }

  const admin = getAdminClient();
  if (!admin) {
    return jsonResponse(
      { sent: false, verified: false, error: "Server configuration is incomplete." },
      503,
      corsHeaders,
    );
  }

  const payload = await req.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return jsonResponse({ error: "Invalid request payload." }, 400, corsHeaders);
  }

  const action = String(payload.action ?? "").trim().toLowerCase();
  const email = normalizeEmail(payload.email);
  if (!email) {
    return jsonResponse({ error: "Enter a valid email address." }, 400, corsHeaders);
  }

  // Verify email exists in public.applications before sending or verifying OTP
  const { data: ownerInfo, error: lookupErr } = await admin.rpc(
    "find_application_owner_by_email",
    { p_email: email },
  );
  if (lookupErr) {
    console.error("find_application_owner_by_email error:", lookupErr.code, lookupErr.message);
    return jsonResponse(
      {
        error:
          "Database helper is missing or unavailable. Please run the latest supabase/schema.sql in Supabase SQL Editor.",
      },
      500,
      corsHeaders,
    );
  }

  if (ownerInfo?.is_staff) {
    return jsonResponse(
      {
        sent: false,
        verified: false,
        code: "STAFF_ACCOUNT",
        error: "Staff accounts must sign in using email and password on the Admin Dashboard.",
      },
      403,
      corsHeaders,
    );
  }

  if (!ownerInfo?.found) {
    return jsonResponse(
      {
        sent: false,
        verified: false,
        code: "NOT_FOUND",
        error:
          "No data found in our database for this email address. Please submit an application first or use the email entered on your form.",
      },
      404,
      corsHeaders,
    );
  }

  const dbStudentName = String(ownerInfo.full_name ?? "").trim();

  // ---------------------------------------------------------------------------
  // ACTION: request — generate, hash, store (5 min expiry), and email OTP
  // ---------------------------------------------------------------------------
  if (action === "request") {
    if (!RESEND_API_KEY) {
      return jsonResponse(
        { sent: false, error: "Email service (RESEND_API_KEY) is not configured on the server." },
        503,
        corsHeaders,
      );
    }

    const now = Date.now();
    const oneHourAgoIso = new Date(now - 60 * 60 * 1000).toISOString();

    // Enforce hourly limit and resend cooldown
    const { data: recentRows, error: rateErr } = await admin
      .from("email_otp_codes")
      .select("created_at")
      .eq("email", email)
      .gte("created_at", oneHourAgoIso)
      .order("created_at", { ascending: false });

    if (rateErr) {
      console.error("email_otp_codes rate check error:", rateErr.code, rateErr.message);
      return jsonResponse(
        {
          sent: false,
          error:
            "OTP table is missing or unavailable. Please run the latest supabase/schema.sql in Supabase SQL Editor.",
        },
        500,
        corsHeaders,
      );
    }

    if (Array.isArray(recentRows) && recentRows.length > 0) {
      const latestMs = new Date(recentRows[0].created_at).getTime();
      const elapsedSec = Math.floor((now - latestMs) / 1000);
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const retryAfter = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return jsonResponse(
          {
            sent: false,
            code: "RATE_LIMITED",
            retry_after: retryAfter,
            error: `Please wait ${retryAfter} seconds before requesting a new verification code.`,
          },
          429,
          corsHeaders,
        );
      }
      if (recentRows.length >= MAX_REQUESTS_PER_HOUR) {
        return jsonResponse(
          {
            sent: false,
            code: "RATE_LIMITED",
            error: "Too many OTP requests for this email. Please try again in an hour.",
          },
          429,
          corsHeaders,
        );
      }
    }

    // Invalidate any previous unconsumed OTPs for this email
    await admin
      .from("email_otp_codes")
      .update({ consumed_at: new Date(now).toISOString() })
      .eq("email", email)
      .is("consumed_at", null);

    // Clean up expired rows older than 24 hours for this email
    await admin
      .from("email_otp_codes")
      .delete()
      .eq("email", email)
      .lt("expires_at", new Date(now - 24 * 60 * 60 * 1000).toISOString());

    const otp = generateSixDigitOtp();
    const salt = generateSaltHex();
    const hash = await hashOtp(salt, email, otp);
    const expiresAt = new Date(now + OTP_TTL_SECONDS * 1000);

    const { data: inserted, error: insertErr } = await admin
      .from("email_otp_codes")
      .insert({
        email,
        code_salt: salt,
        code_hash: hash,
        attempts: 0,
        expires_at: expiresAt.toISOString(),
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      console.error("email_otp_codes insert error:", insertErr?.code, insertErr?.message);
      return jsonResponse(
        { sent: false, error: "Could not create a verification code. Please try again." },
        500,
        corsHeaders,
      );
    }

    const displayName = dbStudentName || String(payload.name ?? "").trim().slice(0, 100) || "Student";
    const template = buildOtpEmailTemplate({
      studentName: displayName,
      otp,
      expiresAt,
    });

    try {
      await sendResendEmail(email, template.subject, template.html, template.text);
    } catch (err) {
      // Remove the unsent OTP row so the student isn't blocked by cooldown
      await admin.from("email_otp_codes").delete().eq("id", inserted.id);
      const safeMsg = err instanceof Error ? err.message : "Email delivery failed.";
      console.error("student-email-otp resend error:", safeMsg);
      return jsonResponse(
        {
          sent: false,
          error: `Could not send verification email right now (${safeMsg}). Confirm ${OTP_FROM_EMAIL} is verified in Resend.`,
        },
        502,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        sent: true,
        email,
        full_name: dbStudentName,
        expires_in: OTP_TTL_SECONDS,
        expires_at: expiresAt.toISOString(),
      },
      200,
      corsHeaders,
    );
  }

  // ---------------------------------------------------------------------------
  // ACTION: verify — validate 6-digit OTP & establish Supabase Auth session
  // ---------------------------------------------------------------------------
  if (action === "verify") {
    const code = String(payload.code ?? "").trim();
    if (!/^[0-9]{6}$/.test(code)) {
      return jsonResponse(
        { verified: false, error: "Enter the 6-digit verification code sent to your email." },
        400,
        corsHeaders,
      );
    }

    const { data: otpRow, error: fetchErr } = await admin
      .from("email_otp_codes")
      .select("id, code_salt, code_hash, attempts, expires_at, consumed_at")
      .eq("email", email)
      .is("consumed_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr) {
      console.error("email_otp_codes fetch error:", fetchErr.code, fetchErr.message);
      return jsonResponse(
        { verified: false, error: "Could not verify the code right now. Please try again." },
        500,
        corsHeaders,
      );
    }

    if (!otpRow) {
      return jsonResponse(
        { verified: false, error: "No active verification code found. Please request a new OTP." },
        400,
        corsHeaders,
      );
    }

    if (new Date(otpRow.expires_at).getTime() <= Date.now()) {
      await admin
        .from("email_otp_codes")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", otpRow.id);
      return jsonResponse(
        {
          verified: false,
          code: "OTP_EXPIRED",
          error: "This verification code has expired (5-minute limit). Please request a new code.",
        },
        400,
        corsHeaders,
      );
    }

    if ((otpRow.attempts ?? 0) >= MAX_VERIFY_ATTEMPTS) {
      await admin
        .from("email_otp_codes")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", otpRow.id);
      return jsonResponse(
        {
          verified: false,
          code: "TOO_MANY_ATTEMPTS",
          error: "Too many incorrect attempts. Please request a new verification code.",
        },
        429,
        corsHeaders,
      );
    }

    const candidateHash = await hashOtp(otpRow.code_salt, email, code);
    if (!constantTimeEquals(candidateHash, otpRow.code_hash)) {
      const nextAttempts = (otpRow.attempts ?? 0) + 1;
      await admin
        .from("email_otp_codes")
        .update({
          attempts: nextAttempts,
          ...(nextAttempts >= MAX_VERIFY_ATTEMPTS
            ? { consumed_at: new Date().toISOString() }
            : {}),
        })
        .eq("id", otpRow.id);
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - nextAttempts);
      return jsonResponse(
        {
          verified: false,
          error:
            remaining > 0
              ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Too many incorrect attempts. Please request a new verification code.",
        },
        401,
        corsHeaders,
      );
    }

    // Atomically consume the verified OTP so it cannot be replayed
    const { data: consumedRow, error: consumeErr } = await admin
      .from("email_otp_codes")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", otpRow.id)
      .is("consumed_at", null)
      .select("id")
      .maybeSingle();

    if (consumeErr || !consumedRow) {
      return jsonResponse(
        { verified: false, error: "This verification code has already been used. Please request a new one." },
        400,
        corsHeaders,
      );
    }

    const displayName = dbStudentName || String(payload.name ?? "").trim().slice(0, 100);

    // Mint a real Supabase Auth magiclink token WITHOUT sending Supabase's default email
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: displayName ? { data: { full_name: displayName } } : undefined,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    const verificationType = (linkData?.properties?.verification_type || "magiclink") as
      | "magiclink"
      | "email";

    if (linkErr || !hashedToken) {
      console.error("generateLink error:", linkErr?.message);
      return jsonResponse(
        { verified: false, error: "Verification succeeded, but could not start your session. Please try again." },
        500,
        corsHeaders,
      );
    }

    // Exchange hashed_token server-side when anon key is present so it never leaves the server
    const anonClient = getAnonClient();
    if (anonClient) {
      const { data: sessionData, error: sessionErr } = await anonClient.auth.verifyOtp({
        token_hash: hashedToken,
        type: verificationType,
      });
      if (!sessionErr && sessionData?.session?.access_token && sessionData?.session?.refresh_token) {
        return jsonResponse(
          {
            verified: true,
            email,
            full_name: displayName,
            session: {
              access_token: sessionData.session.access_token,
              refresh_token: sessionData.session.refresh_token,
            },
          },
          200,
          corsHeaders,
        );
      }
      if (sessionErr) {
        console.error("server verifyOtp error:", sessionErr.message);
      }
    }

    // Fallback: let the client redeem the one-time token_hash directly
    return jsonResponse(
      {
        verified: true,
        email,
        full_name: displayName,
        token_hash: hashedToken,
        verification_type: verificationType,
      },
      200,
      corsHeaders,
    );
  }

  return jsonResponse({ error: "Unsupported action." }, 400, corsHeaders);
});
