import { createClient } from '@supabase/supabase-js'
import { isUUID } from '../utils/usernameUtils'

const url = import.meta.env.VITE_SUPABASE_URL!
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY!

export const getPublicSupabase = (salonId: string) =>
  createClient(url, anon, {
    global: {
      headers: { 'x-salon-id': salonId },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })

export async function resolveUsernameToUserId(identifier: string): Promise<string | null> {
  if (isUUID(identifier)) {
    return identifier;
  }

  const tempClient = createClient(url, anon);

  const { data, error } = await tempClient
    .from('profiles')
    .select('id')
    .eq('username', identifier)
    .maybeSingle();

  if (error || !data) {
    console.error('Error resolving username:', error);
    return null;
  }

  return data.id;
}
