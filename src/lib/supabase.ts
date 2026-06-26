import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://lwqjdxvzxollwkcqmbjc.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3cWpkeHZ6eG9sbHdrY3FtYmpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzNDg2NjEsImV4cCI6MjA5MzkyNDY2MX0.aE4ZdRMnUgj2CH1O41z91PgLrF6XigvfD09qkT3i6jo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Table name helpers
const SESSION_ID = '69cc5d8d80';
export const TABLES = {
  profiles: `app_${SESSION_ID}_profiles`,
  leads: `app_${SESSION_ID}_leads`,
  lead_history: `app_${SESSION_ID}_lead_history`,
} as const;

// Auth helpers
export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string, fullName: string) {
  return supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: window.location.origin,
    },
  });
}

export async function signOut() {
  return supabase.auth.signOut();
}

export async function resetPassword(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/callback`,
  });
}

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getCurrentSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}