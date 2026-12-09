// Supabase Edge Function: emails after a new student application.
// Replaces the Django serializer's Resend email (student confirmation + staff alert).
// NOTE: the old PDF attachment (ReportLab) is not ported; staff see everything in the
// Supabase Table Editor. Add a PDF step here later if you need one.
//
// Triggered by a Database Webhook on INSERT into public.applications
// (see SUPABASE_SETUP.md, step 6).

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";
const STAFF_EMAIL = Deno.env.get("STAFF_NOTIFICATION_EMAIL") ?? "";
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "ACE CONSULTANCY <noreply@dsuvamshieducare.org>";

const esc = (v: unknown) =>
  String(v ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

async function sendEmail(to: string, subject: string, html: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, html, text }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req) => {
  // Only the database webhook (which knows the shared secret) may call this.
  if (!WEBHOOK_SECRET || req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!RESEND_API_KEY) return new Response("RESEND_API_KEY not set", { status: 500 });

  const payload = await req.json().catch(() => null);
  if (payload?.type !== "INSERT" || payload?.table !== "applications" || !payload.record) {
    return new Response("Ignored", { status: 200 });
  }
  const a = payload.record;
  const fullName = [a.first_name, a.last_name].filter(Boolean).join(" ");

  const results: string[] = [];

  // 1) confirmation to the student
  try {
    await sendEmail(
      a.email_id,
      `Application Received - ${a.application_id}`,
      `<p>Dear ${esc(a.first_name)},</p>
       <p>Your application has been received successfully.</p>
       <p><b>Application ID:</b> ${esc(a.application_id)}<br>
          <b>College:</b> ${esc(a.college_name)}<br>
          <b>Course:</b> ${esc(a.course_name)}<br>
          <b>Community:</b> ${esc(a.community)}</p>
       <p>Our team will review your application and contact you shortly.</p>
       <p>Best regards,<br>ACE CONSULTANCY Team</p>`,
      `Dear ${a.first_name},\n\nYour application has been received.\nApplication ID: ${a.application_id}\nCollege: ${a.college_name}\nCourse: ${a.course_name}\n\nOur team will contact you shortly.\n\nACE CONSULTANCY Team`,
    );
    results.push("student:sent");
  } catch (e) {
    console.error("student email failed", e);
    results.push("student:failed");
  }

  // 2) alert to staff (no Aadhaar number in email)
  if (STAFF_EMAIL) {
    try {
      await sendEmail(
        STAFF_EMAIL,
        `New application ${a.application_id}: ${fullName}`,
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
        `New application ${a.application_id}\nName: ${fullName}\nMobile: ${a.mobile_number}\nCollege: ${a.college_name}\nCourse: ${a.course_name}`,
      );
      results.push("staff:sent");
    } catch (e) {
      console.error("staff email failed", e);
      results.push("staff:failed");
    }
  }

  // Always 200 so the webhook does not retry and double-send the student email.
  return new Response(JSON.stringify({ results }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
