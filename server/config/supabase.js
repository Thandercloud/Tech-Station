import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

export const SUPABASE_PROJECT_ID = 'texgscrozgbeyoftzdiw';
export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || `https://${SUPABASE_PROJECT_ID}.supabase.co`;
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Primary Supabase client (Prefers Service Role key on server for full backend access, falls back to anon)
const activeKey = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY || 'dummy_anon_key_for_initialization';
export const supabase = createClient(SUPABASE_URL, activeKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

/**
 * Checks whether Supabase environment credentials have been supplied
 */
export function isSupabaseConfigured() {
  return Boolean(
    (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)
  );
}

export default supabase;
