import { createClient } from "@supabase/supabase-js";

// Set these in .env (local) and in your hosting project's Environment Variables.
// Use the *anon* / *publishable* key here, NEVER the service_role / secret key.
const rawUrl = String(import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const rawKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

const isValidHttpUrl = /^https?:\/\/[^/\s]+\.[^/\s]+/i.test(rawUrl);
const isPlaceholder =
  !rawUrl ||
  !rawKey ||
  rawUrl.includes("YOUR-REF") ||
  rawKey.includes("your anon");

export const isSupabaseConfigured = Boolean(isValidHttpUrl && !isPlaceholder);

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;
