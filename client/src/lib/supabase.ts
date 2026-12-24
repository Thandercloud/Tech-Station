import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Frontend environment variables (Vite exposes variables prefixed with VITE_).
 * Never place Supabase service-role keys in frontend code.
 */
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured: boolean = Boolean(supabaseUrl && supabaseAnonKey);

let clientInstance: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Reusable Supabase client instance for browser use.
 * Returns null if VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not configured.
 */
export const supabase: SupabaseClient | null = clientInstance;

/**
 * Returns the initialized Supabase client or throws a clear configuration error.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!clientInstance) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
    );
  }
  return clientInstance;
}

export interface SupabaseResult<T> {
  data: T | null;
  error: string | null;
}

/**
 * Safely checks connectivity against the configured Supabase project
 * without assuming any specific table schema.
 */
export async function checkSupabaseConnection(): Promise<SupabaseResult<{ reachable: boolean; status: number }>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase environment variables are not configured.',
    };
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'HEAD',
      headers: {
        apikey: supabaseAnonKey,
      },
    });
    return {
      data: {
        reachable: response.ok || response.status === 401 || response.status === 404,
        status: response.status,
      },
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Supabase.';
    return { data: null, error: message };
  }
}

/**
 * Reusable safe query helper wrapping any Supabase promise.
 */
export async function safeSupabaseQuery<T>(
  queryFn: (client: SupabaseClient) => PromiseLike<{ data: T | null; error: { message: string } | null }>
): Promise<SupabaseResult<T>> {
  if (!clientInstance) {
    return {
      data: null,
      error: 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await queryFn(clientInstance);
    if (error) {
      return { data: null, error: error.message };
    }
    return { data, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected Supabase error.';
    return { data: null, error: message };
  }
}

export default supabase;
