// Supabase Edge Function: confirmation & staff alert emails for student applications
// and contact form enquiries.
//
// Supports two secure invocation modes:
//   1. Direct post-submission invoke from the frontend:
//      POST { action: "application", application_id: "APP-..." }
//      POST { action: "contact", reference_id: "MSG-..." }
//      Looks up the saved database row server-side using SUPABASE_SERVICE_ROLE_KEY
//      and atomically claims `confirmation_email_sent_at` so each submission sends
//      at most one confirmation email (prevents open-relay / spam abuse).
//   2. Supabase Database Webhook on INSERT into public.applications or public.contact_messages
//      with header `x-webhook-secret: <WEBHOOK_SECRET>`.
//
// Required Edge Function secrets (configure via `supabase secrets set`):
//   RESEND_API_KEY
//   STAFF_NOTIFICATION_EMAIL (optional, recommended)
//   FROM_EMAIL (optional, defaults to LevelUp Consultancy)
//   WEBHOOK_SECRET (required only for Database Webhook mode)
//   SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY (auto-injected by Supabase Edge Functions)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";
const STAFF_EMAIL = Deno.env.get("STAFF_NOTIFICATION_EMAIL") ?? "";
const FROM_EMAIL =
  Deno.env.get("FROM_EMAIL") ?? "LevelUp Consultancy <noreply@levelup.in>";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin =
    ALLOWED_ORIGINS.length > 0
      ? ALLOWED_ORIGINS.includes(origin)
        ? origin
        : ALLOWED_ORIGINS[0]
      : origin || "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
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

function constantTimeEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sendEmail(to: string, subject: string, html: string, text: string) {
  if (!isValidEmail(to)) {
    throw new Error("Invalid recipient email address");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: [to],
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend HTTP ${res.status}`);
  }
}

async function dispatchApplicationEmails(a: Record<string, unknown>) {
  const results: string[] = [];
  const fullName = [a.first_name, a.last_name].filter(Boolean).join(" ") || "Applicant";
  let userEmailSent = false;

  // 1) Confirmation email to student
  try {
    await sendEmail(
      String(a.email_id ?? ""),
      `Application Received - ${String(a.application_id ?? "")}`,
      `<p>Dear ${esc(a.first_name || "Student")},</p>
       <p>Your admission application has been received successfully by LevelUp Consultancy.</p>
       <p><b>Application ID:</b> ${esc(a.application_id)}<br>
          <b>College:</b> ${esc(a.college_name)}<br>
          <b>Course:</b> ${esc(a.course_name)}<br>
          <b>Community:</b> ${esc(a.community)}</p>
       <p>Our admissions team will review your application and contact you shortly.</p>
       <p>Best regards,<br>LevelUp Consultancy Team</p>`,
      `Dear ${String(a.first_name || "Student")},\n\nYour application has been received.\nApplication ID: ${String(a.application_id ?? "")}\nCollege: ${String(a.college_name ?? "")}\nCourse: ${String(a.course_name ?? "")}\n\nOur team will contact you shortly.\n\nLevelUp Consultancy Team`,
    );
    results.push("student:sent");
    userEmailSent = true;
  } catch (err) {
    console.error("student email failed:", err instanceof Error ? err.message : "error");
    results.push("student:failed");
  }

  // 2) Staff alert email (never includes Aadhaar number)
  if (STAFF_EMAIL && isValidEmail(STAFF_EMAIL)) {
    try {
      await sendEmail(
        STAFF_EMAIL,
        `New application ${String(a.application_id ?? "")}: ${fullName}`,
        `<p><b>New student application</b></p>
         <p><b>ID:</b> ${esc(a.application_id)}<br>
            <b>Name:</b> ${esc(fullName)}<br>
            <b>Mobile:</b> ${esc(a.mobile_number)}<br>
            <b>Email:</b> ${esc(a.email_id)}<br>
            <b>College:</b> ${esc(a.college_name)}<br>
            <b>Course:</b> ${esc(a.course_name)}<br>
            <b>Community:</b> ${esc(a.community)}<br>
            <b>Referred by:</b> ${esc(a.reference_name)}</p>
         <p>Open the <i>applications</i> table in the Supabase dashboard for full details.</p>`,
        `New application ${String(a.application_id ?? "")}\nName: ${fullName}\nMobile: ${String(a.mobile_number ?? "")}\nCollege: ${String(a.college_name ?? "")}\nCourse: ${String(a.course_name ?? "")}`,
      );
      results.push("staff:sent");
    } catch (err) {
      console.error("staff email failed:", err instanceof Error ? err.message : "error");
      results.push("staff:failed");
    }
  }

  return { results, userEmailSent };
}

async function dispatchContactEmails(m: Record<string, unknown>) {
  const results: string[] = [];
  let userEmailSent = false;

  // 1) Acknowledgement to the enquirer
  try {
    await sendEmail(
      String(m.email ?? ""),
      `Enquiry Received - ${String(m.reference_id ?? "")}`,
      `<p>Dear ${esc(m.full_name || "Student")},</p>
       <p>Thank you for contacting LevelUp Consultancy. We have received your message and our team will reply within 24 hours on business days.</p>
       <p><b>Reference ID:</b> ${esc(m.reference_id)}<br>
          <b>Subject:</b> ${esc(m.subject)}<br>
          <b>Message:</b> ${esc(m.message)}</p>
       <p>Best regards,<br>LevelUp Consultancy Team</p>`,
      `Dear ${String(m.full_name || "Student")},\n\nThank you for contacting LevelUp Consultancy.\nReference ID: ${String(m.reference_id ?? "")}\nSubject: ${String(m.subject ?? "")}\n\nWe will reply within 24 hours on business days.\n\nLevelUp Consultancy Team`,
    );
    results.push("sender:sent");
    userEmailSent = true;
  } catch (err) {
    console.error("contact confirmation email failed:", err instanceof Error ? err.message : "error");
    results.push("sender:failed");
  }

  // 2) Alert to staff
  if (STAFF_EMAIL && isValidEmail(STAFF_EMAIL)) {
    try {
      await sendEmail(
        STAFF_EMAIL,
        `New contact enquiry ${String(m.reference_id ?? "")}: ${String(m.subject ?? "")}`,
        `<p><b>New contact enquiry</b></p>
         <p><b>Reference:</b> ${esc(m.reference_id)}<br>
            <b>Name:</b> ${esc(m.full_name)}<br>
            <b>Phone:</b> ${esc(m.phone)}<br>
            <b>Email:</b> ${esc(m.email)}<br>
            <b>Subject:</b> ${esc(m.subject)}<br>
            <b>Message:</b><br>${esc(m.message).replace(/\n/g, "<br>")}</p>
         <p>Open the <i>contact_messages</i> table in Supabase to manage this enquiry.</p>`,
        `New contact enquiry ${String(m.reference_id ?? "")}\nName: ${String(m.full_name ?? "")}\nPhone: ${String(m.phone ?? "")}\nEmail: ${String(m.email ?? "")}\nSubject: ${String(m.subject ?? "")}\nMessage: ${String(m.message ?? "")}`,
      );
      results.push("staff:sent");
    } catch (err) {
      console.error("contact staff email failed:", err instanceof Error ? err.message : "error");
      results.push("staff:failed");
    }
  }

  return { results, userEmailSent };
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

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }
  if (!RESEND_API_KEY) {
    return jsonResponse({ sent: false, error: "RESEND_API_KEY not configured" }, 503, corsHeaders);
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
      const appId = String(payload.record.application_id ?? "");
      if (admin && appId) {
        const { data: claimed } = await admin
          .from("applications")
          .update({ confirmation_email_sent_at: new Date().toISOString() })
          .eq("application_id", appId)
          .is("confirmation_email_sent_at", null)
          .select("application_id");
        if (!claimed || claimed.length === 0) {
          return jsonResponse({ results: ["already_sent"], sent: true }, 200, corsHeaders);
        }
      }
      const { results, userEmailSent } = await dispatchApplicationEmails(payload.record);
      if (admin && appId && !userEmailSent) {
        await admin
          .from("applications")
          .update({ confirmation_email_sent_at: null })
          .eq("application_id", appId);
      }
      return jsonResponse({ results, sent: userEmailSent }, 200, corsHeaders);
    }

    if (payload.table === "contact_messages") {
      const refId = String(payload.record.reference_id ?? "");
      if (admin && refId) {
        const { data: claimed } = await admin
          .from("contact_messages")
          .update({ confirmation_email_sent_at: new Date().toISOString() })
          .eq("reference_id", refId)
          .is("confirmation_email_sent_at", null)
          .select("reference_id");
        if (!claimed || claimed.length === 0) {
          return jsonResponse({ results: ["already_sent"], sent: true }, 200, corsHeaders);
        }
      }
      const { results, userEmailSent } = await dispatchContactEmails(payload.record);
      if (admin && refId && !userEmailSent) {
        await admin
          .from("contact_messages")
          .update({ confirmation_email_sent_at: null })
          .eq("reference_id", refId);
      }
      return jsonResponse({ results, sent: userEmailSent }, 200, corsHeaders);
    }

    return jsonResponse({ results: ["ignored"] }, 200, corsHeaders);
  }

  // Mode 2: Direct post-submission invoke from frontend (strict ID lookup, atomic once-only send)
  if (!admin) {
    return jsonResponse({ sent: false, error: "Supabase service client not configured" }, 503, corsHeaders);
  }

  if (payload.action === "application") {
    const applicationId = String(payload.application_id ?? "").trim();
    if (!/^APP-[A-Z0-9-]{6,40}$/.test(applicationId)) {
      return jsonResponse({ sent: false, error: "Invalid application reference" }, 400, corsHeaders);
    }

    // Atomically claim the row only if email has not been sent yet
    const { data: claimed, error: claimErr } = await admin
      .from("applications")
      .update({ confirmation_email_sent_at: new Date().toISOString() })
      .eq("application_id", applicationId)
      .is("confirmation_email_sent_at", null)
      .select(
        "application_id, first_name, last_name, mobile_number, email_id, college_name, course_name, community, reference_name",
      )
      .maybeSingle();

    if (claimErr) {
      return jsonResponse({ sent: false, error: "Database lookup failed" }, 500, corsHeaders);
    }
    if (!claimed) {
      // Either already sent (idempotent) or unknown reference
      const { data: existing } = await admin
        .from("applications")
        .select("confirmation_email_sent_at")
        .eq("application_id", applicationId)
        .maybeSingle();
      if (existing?.confirmation_email_sent_at) {
        return jsonResponse({ sent: true, alreadySent: true }, 200, corsHeaders);
      }
      return jsonResponse({ sent: false, error: "Application not found" }, 404, corsHeaders);
    }

    const { results, userEmailSent } = await dispatchApplicationEmails(claimed);
    if (!userEmailSent) {
      await admin
        .from("applications")
        .update({ confirmation_email_sent_at: null })
        .eq("application_id", applicationId);
      return jsonResponse({ sent: false, results, error: "Email delivery failed" }, 502, corsHeaders);
    }

    return jsonResponse({ sent: true, results }, 200, corsHeaders);
  }

  if (payload.action === "contact") {
    const referenceId = String(payload.reference_id ?? "").trim();
    if (!/^MSG-[A-Z0-9-]{6,40}$/.test(referenceId)) {
      return jsonResponse({ sent: false, error: "Invalid enquiry reference" }, 400, corsHeaders);
    }

    const { data: claimed, error: claimErr } = await admin
      .from("contact_messages")
      .update({ confirmation_email_sent_at: new Date().toISOString() })
      .eq("reference_id", referenceId)
      .is("confirmation_email_sent_at", null)
      .select("reference_id, full_name, phone, email, subject, message")
      .maybeSingle();

    if (claimErr) {
      return jsonResponse({ sent: false, error: "Database lookup failed" }, 500, corsHeaders);
    }
    if (!claimed) {
      const { data: existing } = await admin
        .from("contact_messages")
        .select("confirmation_email_sent_at")
        .eq("reference_id", referenceId)
        .maybeSingle();
      if (existing?.confirmation_email_sent_at) {
        return jsonResponse({ sent: true, alreadySent: true }, 200, corsHeaders);
      }
      return jsonResponse({ sent: false, error: "Enquiry not found" }, 404, corsHeaders);
    }

    const { results, userEmailSent } = await dispatchContactEmails(claimed);
    if (!userEmailSent) {
      await admin
        .from("contact_messages")
        .update({ confirmation_email_sent_at: null })
        .eq("reference_id", referenceId);
      return jsonResponse({ sent: false, results, error: "Email delivery failed" }, 502, corsHeaders);
    }

    return jsonResponse({ sent: true, results }, 200, corsHeaders);
  }

  return jsonResponse({ sent: false, error: "Unsupported action" }, 400, corsHeaders);
});
