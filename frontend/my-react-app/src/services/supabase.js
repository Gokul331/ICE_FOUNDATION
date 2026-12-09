import { createClient } from "@supabase/supabase-js";

// Set these in frontend/my-react-app/.env (local) and in the Vercel project's
// Environment Variables. Use the *anon* / *publishable* key here, NEVER the
// service_role / secret key.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      // Visitors are anonymous: nothing to persist or refresh.
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;
