// One-time (re-runnable) import of the public Tamil Nadu college list into Supabase.
//
//   cd frontend/my-react-app
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key \
//   npm run import:colleges
//
// The service_role key bypasses Row Level Security. Use it ONLY here, on your own
// computer. Never put it in the frontend, in Vercel's VITE_* variables, or in git.
//
// Re-running updates colleges (matched by aicte_id) and replaces their programmes.
// Your own columns (fees_range, website, logo_url, is_featured, notes, is_active)
// are NOT touched on re-run.

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STATE = process.env.STATE || "Tamil Nadu";
const SOURCE = `https://indian-colleges-list.vercel.app/api/institutions/states/${encodeURIComponent(STATE)}`;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The source API contains broken characters (e.g. "Ã¢â¬â" for a dash).
const clean = (value) =>
  String(value ?? "")
    .replace(/Ã¢[^\x00-\x7F]{0,6}/g, "-")
    .replace(/Ã‚Â/g, "")
    .replace(/[\u0080-\u009F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/,\s*$/, "");

const chunk = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

console.log(`Fetching ${SOURCE}`);
const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`Source API returned ${res.status}`);
const payload = await res.json();
const items = Array.isArray(payload?.data) ? payload.data : [];
if (items.length === 0) throw new Error("Source API returned no institutions.");
console.log(`Fetched ${items.length} institutions`);

// 1) colleges (upsert by aicte_id; skips ones with no id)
const colleges = items
  .filter((c) => clean(c.aicte_id))
  .map((c) => ({
    aicte_id: clean(c.aicte_id),
    other_id: clean(c.other_id) || null,
    name: clean(c.institute_name) || "Unnamed Institution",
    address: clean(c.address) || null,
    district: clean(c.district) || null,
    state: clean(c.state) || STATE,
    institution_type: clean(c.institution_type) || null,
    university:
      clean(c.university) && clean(c.university).toUpperCase() !== "NOT APPLICABLE"
        ? clean(c.university)
        : null,
    women_only: String(c.women).toUpperCase() === "Y",
    minority: String(c.minority).toUpperCase() === "Y",
  }));

const idByAicte = new Map();
for (const part of chunk(colleges, 200)) {
  const { data, error } = await supabase
    .from("colleges")
    .upsert(part, { onConflict: "aicte_id" })
    .select("id, aicte_id");
  if (error) throw error;
  data.forEach((r) => idByAicte.set(r.aicte_id, r.id));
}
console.log(`Upserted ${idByAicte.size} colleges`);

// 2) programmes (replace the programmes of the colleges we just imported)
const collegeIds = [...idByAicte.values()];
for (const part of chunk(collegeIds, 200)) {
  const { error } = await supabase.from("college_programmes").delete().in("college_id", part);
  if (error) throw error;
}

const programmes = items.flatMap((c) => {
  const collegeId = idByAicte.get(clean(c.aicte_id));
  if (!collegeId) return [];
  return (Array.isArray(c.programmes) ? c.programmes : [])
    .filter((p) => clean(p.course))
    .map((p) => ({
      college_id: collegeId,
      programme: clean(p.programme).toUpperCase() || null,
      level: clean(p.level).toUpperCase() || null,
      course: clean(p.course).toUpperCase().replace(/\s*&\s*/g, " AND "),
      course_type: clean(p.course_type) || null,
      shift: clean(p.shift) || null,
      availability: clean(p.availability) || null,
      intake: Number.parseInt(p.intake, 10) || null,
    }));
});

for (const part of chunk(programmes, 500)) {
  const { error } = await supabase.from("college_programmes").insert(part);
  if (error) throw error;
}
console.log(`Inserted ${programmes.length} programmes`);
console.log("Done.");
