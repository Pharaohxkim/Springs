import { createClient } from '@supabase/supabase-js';
import { authStorage } from './authStorage';

/**
 * The single Supabase client re-export (A7). Nothing imports
 * `@supabase/supabase-js` directly; data modules go through the offline
 * repository, which calls this client only when the cache cannot answer.
 */

import type { Database } from '@/types/supabase';
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set. Copy .env.example to .env (see docs/env.md).',
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: authStorage,
  },

  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
