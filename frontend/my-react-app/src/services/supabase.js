import { createClient } from "@supabase/supabase-js";

// Set these in .env (local) and in your hosting project's Environment Variables.
// Use the *anon* / *publishable* key here, NEVER the service_role / secret key.
const stripEnvValue = (value) =>
  String(value ?? "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .trim();

const normalizeSupabaseUrl = (value) =>
  stripEnvValue(value)
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");

const isPlaceholderValue = (value) => {
  const lower = String(value ?? "").toLowerCase();
  if (!lower) return true;
  return (
    lower.includes("your-ref") ||
    lower.includes("your-project") ||
    lower.includes("your_project") ||
    lower.includes("your anon") ||
    lower.includes("your-anon") ||
    lower.includes("your_anon") ||
    lower.includes("your-publishable") ||
    lower.includes("your_publishable") ||
    lower.includes("your-supabase") ||
    lower.includes("your_supabase") ||
    lower.includes("replace-with") ||
    lower.includes("example.supabase.co") ||
    /^<[^>]+>$/.test(lower)
  );
};

const isServiceRoleJwt = (key) => {
  const parts = String(key ?? "").split(".");
  if (parts.length !== 3) return false;
  try {
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(padded));
    return payload?.role === "service_role";
  } catch {
    return false;
  }
};

const rawUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const rawKey = stripEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

let parsedUrl = null;
try {
  if (rawUrl) {
    const candidate = new URL(rawUrl);
    if (
      (candidate.protocol === "https:" || candidate.protocol === "http:") &&
      candidate.hostname.includes(".")
    ) {
      parsedUrl = candidate;
    }
  }
} catch {
  parsedUrl = null;
}

const isPlaceholder = isPlaceholderValue(rawUrl) || isPlaceholderValue(rawKey);
const usesServiceRole = isServiceRoleJwt(rawKey);

export const supabaseHost = parsedUrl ? parsedUrl.hostname : "";

export const supabaseConfigIssue = !rawUrl || !rawKey
  ? "missing"
  : isPlaceholder
    ? "placeholder"
    : usesServiceRole
      ? "service_role_key"
      : !parsedUrl
        ? "invalid_url"
        : null;

export const isSupabaseConfigured = Boolean(parsedUrl && !isPlaceholder && !usesServiceRole);

if (supabaseConfigIssue && supabaseConfigIssue !== "missing") {
  console.warn(
    supabaseConfigIssue === "placeholder"
      ? "Supabase environment variables still contain placeholder values. Running in local preview mode until real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values are set."
      : supabaseConfigIssue === "service_role_key"
        ? "VITE_SUPABASE_ANON_KEY must be the public anon/publishable key, not the service_role key."
        : "VITE_SUPABASE_URL is not a valid http(s) URL. Running in local preview mode."
  );
}

export const supabase = isSupabaseConfigured
  ? createClient(parsedUrl.origin, rawKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

