import { supabase } from '@/lib/supabase';

export type SignInResult =
  | { ok: true }
  | { ok: false; code: 'invalid-credentials' | 'network' | 'unknown'; message: string };

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<SignInResult> {
  if (!navigator.onLine) {
    return {
      ok: false,
      code: 'network',
      message: 'First sign-in requires an internet connection.',
    };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return { ok: true };
  if (error.message.toLowerCase().includes('invalid login')) {
    return { ok: false, code: 'invalid-credentials', message: 'Email or password is incorrect.' };
  }
  if (error.message.toLowerCase().includes('failed to fetch')) {
    return { ok: false, code: 'network', message: 'Network error. Check your connection.' };
  }
  return { ok: false, code: 'unknown', message: error.message };
}

export type MagicLinkResult =
  | { ok: true }
  | { ok: false; message: string };

export async function sendMagicLink(email: string): Promise<MagicLinkResult> {
  if (!navigator.onLine) {
    return { ok: false, message: 'Sending a link requires an internet connection.' };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export type OAuthProvider = 'google' | 'apple';

export async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
  const redirectTo = `${window.location.origin}/`;
  await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  });
}