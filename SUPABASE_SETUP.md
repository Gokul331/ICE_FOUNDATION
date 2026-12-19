# Supabase setup

This repo's website now uses **Supabase** instead of the Django backend:

| Before (Django) | Now (Supabase) |
|---|---|
| College data fetched in the browser from a public API | Stored in your own Postgres tables, loaded with `get_institutions()` (falls back to the public API if Supabase is empty/unreachable) |
| `POST /api/submit-application/` | `submit_application()` Postgres function (server-side validation) |
| Contact form enquiry | `submit_contact_message()` Postgres function + `contact_messages` table |
| Django admin to view applications | Supabase **Table Editor** (`applications` and `contact_messages` tables) |
| Resend email from Django | `notify-application` Edge Function (called after submission & optional Database Webhook) |
| `/media` public file serving | Not needed (the form never uploaded files) |

The `backend/` folder is no longer used by the frontend. Keep it until you have
verified everything below, then remove it.

## 1. Create the tables and security rules
Supabase Dashboard -> **SQL Editor** -> New query -> paste all of
[`supabase/schema.sql`](supabase/schema.sql) -> **Run**.

## 2. Import the colleges
On your computer, in `frontend/my-react-app`:

```bash
npm install
SUPABASE_URL=https://YOUR-REF.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key \
npm run import:colleges
```
Find both values in **Project Settings -> API**. The service-role (secret) key
is for this script only. Never put it in the frontend, Vercel's `VITE_*`
variables, or git.

Afterwards run this in the SQL Editor to spot duplicate spellings:
`select distinct course from college_programmes order by 1;`

## 3. Connect the frontend
Copy `.env.example` (at the **repository root**, matching `envDir: '../../'` in `frontend/my-react-app/vite.config.js`) to `.env` and fill in:

```
VITE_SUPABASE_URL=https://YOUR-REF.supabase.co
VITE_SUPABASE_ANON_KEY=your anon / publishable key
```
Vite loads these variables from root `.env` for the app in
`frontend/my-react-app`. Add the same two variables in **Vercel -> Project ->
Settings -> Environment Variables**, then redeploy. Run locally with
`npm run dev` from `frontend/my-react-app`.

## 4. Enable secure application lookup
In Supabase Dashboard -> **Authentication -> Providers -> Phone**, enable phone
sign-in and configure an SMS provider. The **My Applications** page verifies
ownership of the submitted mobile number with a one-time SMS code before it
retrieves any records. It does not expose the applications table to the public
key; the verified-user RPCs are defined in section 7 of `supabase/schema.sql`.

If you already ran the schema, run the new section 7 SQL in the SQL Editor.
Never enable direct `SELECT` access or an RLS policy on `applications` for
`anon` or `authenticated`.

## 5. Test
1. Open `/colleges` and `/application-form`: colleges and courses should load.
   (In the browser Network tab you should see a `get_institutions` request to
   your `*.supabase.co` URL.)
2. Submit a test application.
3. Dashboard -> **Table Editor -> applications**: the row appears.
4. Open `/my-applications`, enter that application's mobile number, verify the
   SMS code, and confirm the application is listed. Open its details and verify
   the application information is available only in the verified session.
5. Check privacy: in the browser console run
   `fetch('https://YOUR-REF.supabase.co/rest/v1/applications', {headers:{apikey:'YOUR_ANON_KEY'}}).then(r=>r.status)`
   It must NOT return 200 with data (expect 401/403 or an empty/denied result).

## 6. Add scholarships
Table Editor -> `scholarships` -> insert rows (title, eligibility, amount,
deadline, description). They are publicly readable. A scholarships page in the
React app is not built yet.

## 7. Emails (Resend) & WhatsApp Messages (Meta WhatsApp Cloud API)
Both `ApplicationForm` and `Contact` save first to Supabase (`applications` / `contact_messages`) and then automatically invoke the `notify-application` Edge Function. Each channel is tracked separately (`confirmation_email_sent_at`, `whatsapp_sent_at`) so enabling only email or only WhatsApp works safely and sends at most once per submission.

> **Important:** Keep all Resend and WhatsApp secrets **strictly inside Supabase Edge Function secrets**. Never put them in `.env` with a `VITE_` prefix.

1. Install the Supabase CLI and log in: `supabase login`, `supabase link --project-ref YOUR-REF`.
2. **Email secrets (Resend):**
   ```bash
   supabase secrets set RESEND_API_KEY=re_... \
     STAFF_NOTIFICATION_EMAIL=you@example.com \
     FROM_EMAIL="LevelUp Consultancy <noreply@yourdomain.com>" \
     WEBHOOK_SECRET=a-long-random-string
   ```
   Verify your sending domain in **Resend Dashboard -> Domains** so confirmation emails arrive cleanly.
3. **WhatsApp secrets (Meta WhatsApp Business Cloud API):**
   From **Meta Developers -> Your App -> WhatsApp -> API Setup**:
   ```bash
   supabase secrets set WHATSAPP_ACCESS_TOKEN=EAAG... \
     WHATSAPP_PHONE_NUMBER_ID=123456789012345 \
     WHATSAPP_STAFF_NUMBER=919003324560 \
     WHATSAPP_API_VERSION=v21.0
   ```
   For production business-initiated messages outside the 24-hour customer reply window, create approved message templates in WhatsApp Manager and set:
   ```bash
   supabase secrets set WHATSAPP_CONTACT_TEMPLATE_NAME=levelup_contact_received \
     WHATSAPP_APP_TEMPLATE_NAME=levelup_application_received \
     WHATSAPP_TEMPLATE_LANG=en
   ```
   - `levelup_contact_received` body parameters (3): `{{1}}` full name, `{{2}}` reference ID (`MSG-...`), `{{3}}` subject.
   - `levelup_application_received` body parameters (4): `{{1}}` first name, `{{2}}` application ID (`APP-...`), `{{3}}` college name, `{{4}}` course name.
   *(If template names are not set, the function sends plain text messages for active 24-hour test windows.)*
4. **Deploy the Edge Function:**
   ```bash
   supabase functions deploy notify-application --no-verify-jwt
   ```
5. *(Optional backup)* Dashboard -> **Database -> Webhooks -> Create** for `applications` and `contact_messages` on **Insert**, pointing to the function URL with header `x-webhook-secret: <the same WEBHOOK_SECRET>`.
6. *(Optional)* Restrict browser CORS origins by setting `ALLOWED_ORIGINS=https://your-domain.com,http://localhost:3000`.

Submit a test application or contact enquiry and check **Dashboard -> Edge Functions -> Logs**.

## 8. Clean up the repository (important)
These were committed to git and should be removed from it:

```bash
git rm -r --cached backend/db.sqlite3 backend/media backend/saved_applications \
  backend/staticfiles backend/backend/__pycache__ backend/colleges/__pycache__
git commit -m "Stop tracking database, uploads and generated files"
```
The old Django `SECRET_KEY` fallback and default superuser password are still in
git history. If the Django backend ever ran in production, rotate them. Once
you no longer need Django, delete `backend/`.

## Known differences
- **My Applications** page: requires Supabase Phone Auth and a configured SMS
  provider. The browser never receives Aadhaar numbers or staff notes.
- **PDF receipt** (ReportLab) is not ported.
- **Aadhaar number** is still collected by the form and stored in
  `applications.aadhar_number`. It is not readable by the public, but consider
  storing only the last 4 digits (edit the form and `submit_application`).
- **Spam**: the function blocks quick duplicates only. Add Cloudflare Turnstile
  or similar before heavy traffic.
