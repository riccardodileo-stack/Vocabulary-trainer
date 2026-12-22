// The client with full access to the database, for the Edge Functions only.
// Uses the new secret key (sb_secret_…), which Supabase gives to every function in
// SUPABASE_SECRET_KEYS; the old service_role key, being retired in 2027, only where the new one
// is missing (a local `supabase start` that is not up to date).
// The version is exact on purpose: publishing a function again must not change its libraries.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    const key = keys.default ?? Object.values(keys)[0];
    if (key) return key;
  } catch {
    // Not JSON: the old key below
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

export const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});
