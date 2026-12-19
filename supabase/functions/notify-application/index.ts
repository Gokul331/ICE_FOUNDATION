// Supabase Edge Function: confirmation emails (Resend) and WhatsApp notifications
// (Meta WhatsApp Business Cloud API) for student applications and contact form enquiries.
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
// Server-side Edge Function secrets (configure via `supabase secrets set`):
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

const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
const WEBHOOK_SECRET = (Deno.env.get("WEBHOOK_SECRET") ?? "").trim();
const STAFF_EMAIL = (Deno.env.get("STAFF_NOTIFICATION_EMAIL") ?? "").trim();
const FROM_EMAIL =
  (Deno.env.get("FROM_EMAIL") ?? "").trim() || "LevelUp Consultancy <noreply@levelup.in>";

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
    throw new Error(`WhatsApp Cloud API HTTP ${res.status}`);
  }
}

async function dispatchApplicationEmails(a: Record<string, unknown>) {
  const results: string[] = [];
  const fullName = [a.first_name, a.last_name].filter(Boolean).join(" ") || "Applicant";
  let userEmailSent = false;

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
    results.push("email:student:sent");
    userEmailSent = true;
  } catch (err) {
    console.error("student email failed:", err instanceof Error ? err.message : "error");
    results.push("email:student:failed");
  }

  // Staff alert email (never includes Aadhaar number)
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
      results.push("email:staff:sent");
    } catch (err) {
      console.error("staff email failed:", err instanceof Error ? err.message : "error");
      results.push("email:staff:failed");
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
    `Hi ${String(a.first_name || "Student")}, your LevelUp Consultancy application has been received.\n\n` +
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
  let userEmailSent = false;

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
    results.push("email:sender:sent");
    userEmailSent = true;
  } catch (err) {
    console.error("contact confirmation email failed:", err instanceof Error ? err.message : "error");
    results.push("email:sender:failed");
  }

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
    `Hi ${String(m.full_name || "there")}, thank you for contacting LevelUp Consultancy!\n\n` +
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

async function processRecordNotifications(
  admin: ReturnType<typeof createClient> | null,
  table: "applications" | "contact_messages",
  idColumn: "application_id" | "reference_id",
  recordId: string,
  fallbackRecord: Record<string, unknown> | null,
) {
  const selectCols =
    table === "applications"
      ? "application_id, first_name, last_name, mobile_number, email_id, college_name, course_name, community, reference_name"
      : "reference_id, full_name, phone, email, subject, message";

  const results: string[] = [];
  let emailSent = false;
  let emailAlreadySent = false;
  let whatsappSent = false;
  let whatsappAlreadySent = false;
  let recordFound = Boolean(fallbackRecord);

  // Channel 1: Email (Resend)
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
        results.push("email:db_error");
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
        results.push("whatsapp:db_error");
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
    return jsonResponse(outcome, outcome.sent || outcome.whatsappSent ? 200 : 502, corsHeaders);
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
    return jsonResponse(outcome, outcome.sent || outcome.whatsappSent ? 200 : 502, corsHeaders);
  }

  return jsonResponse({ sent: false, error: "Unsupported action" }, 400, corsHeaders);
});
