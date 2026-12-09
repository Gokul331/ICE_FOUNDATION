# Supabase setup

This repo's website now uses **Supabase** instead of the Django backend:

| Before (Django) | Now (Supabase) |
|---|---|
| College data fetched in the browser from a public API | Stored in your own Postgres tables, loaded with `get_institutions()` (falls back to the public API if Supabase is empty/unreachable) |
| `POST /api/submit-application/` | `submit_application()` Postgres function (server-side validation) |
| Django admin to view applications | Supabase **Table Editor** (`applications` table) |
| Resend email from Django | `notify-application` Edge Function + Database Webhook |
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
Copy `frontend/.env.example` to `frontend/.env` and fill in:

```
VITE_SUPABASE_URL=https://YOUR-REF.supabase.co
VITE_SUPABASE_ANON_KEY=your anon / publishable key
```
Vite loads these variables from `frontend/.env` for the app in
`frontend/my-react-app`. Add the same two variables in **Vercel -> Project ->
Settings -> Environment Variables**, then redeploy. Run locally with
`npm run dev` from `frontend/my-react-app`.

## 4. Test
1. Open `/colleges` and `/application-form`: colleges and courses should load.
   (In the browser Network tab you should see a `get_institutions` request to
   your `*.supabase.co` URL.)
2. Submit a test application.
3. Dashboard -> **Table Editor -> applications**: the row appears.
4. Check privacy: in the browser console run
   `fetch('https://YOUR-REF.supabase.co/rest/v1/applications', {headers:{apikey:'YOUR_ANON_KEY'}}).then(r=>r.status)`
   It must NOT return 200 with data (expect 401/403 or an empty/denied result).

## 5. Add scholarships
Table Editor -> `scholarships` -> insert rows (title, eligibility, amount,
deadline, description). They are publicly readable. A scholarships page in the
React app is not built yet.

## 6. Emails (optional, replaces the Django/Resend emails)
1. Install the Supabase CLI and log in: `supabase login`, `supabase link --project-ref YOUR-REF`.
2. Set secrets:
   ```bash
   supabase secrets set RESEND_API_KEY=... WEBHOOK_SECRET=a-long-random-string \
     STAFF_NOTIFICATION_EMAIL=you@example.com \
     FROM_EMAIL="ACE CONSULTANCY <noreply@dsuvamshieducare.org>"
   ```
3. Deploy: `supabase functions deploy notify-application --no-verify-jwt`
4. Dashboard -> **Database -> Webhooks -> Create**: table `applications`, event
   **Insert**, type **Supabase Edge Functions** (or HTTP Request to the function
   URL), and add the HTTP header `x-webhook-secret: <the same WEBHOOK_SECRET>`.

This function is untested against your account. Submit a test application and
check the function logs (Dashboard -> Edge Functions -> Logs).

## 7. Clean up the repository (important)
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
- **My Applications** page: applications are private now, so the page shows
  nothing and the PDF download is disabled. Remove the footer link and routes,
  or build a "track my application" lookup later.
- **PDF receipt** (ReportLab) is not ported.
- **Aadhaar number** is still collected by the form and stored in
  `applications.aadhar_number`. It is not readable by the public, but consider
  storing only the last 4 digits (edit the form and `submit_application`).
- **Spam**: the function blocks quick duplicates only. Add Cloudflare Turnstile
  or similar before heavy traffic.
