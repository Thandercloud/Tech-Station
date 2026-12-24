import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

export const SUPABASE_PROJECT_ID = 'texgscrozgbeyoftzdiw';
export const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''
).trim();

// Server-side privileged key (NEVER expose in frontend code)
export const SUPABASE_SERVICE_ROLE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
).trim();

export const SUPABASE_ANON_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const activeKey = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;

/**
 * Checks whether Supabase credentials have been supplied on the server.
 */
export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && activeKey);
}

/**
 * Checks whether the privileged service-role key is configured on the server.
 */
export function hasServiceRoleKey() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Reusable server-side Supabase client (uses service-role key when available,
 * never sends dummy keys, and returns null when unconfigured).
 */
export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, activeKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    })
  : null;

/**
 * Returns the initialized Supabase client or throws a clear 503-friendly error.
 */
export function getSupabase() {
  if (!supabase) {
    const err = new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) in environment variables.'
    );
    err.statusCode = 503;
    throw err;
  }
  return supabase;
}

/**
 * Lightweight connectivity check against the public catalog table.
 */
export async function checkSupabaseHealth() {
  if (!supabase) {
    return { configured: false, connected: false, error: 'Missing Supabase environment variables' };
  }

  try {
    const { error } = await supabase.from('categories').select('id', { head: true, count: 'exact' });
    if (error) {
      return { configured: true, connected: false, error: error.message };
    }
    return { configured: true, connected: true, error: null };
  } catch (err) {
    return { configured: true, connected: false, error: err.message };
  }
}

export default supabase;
