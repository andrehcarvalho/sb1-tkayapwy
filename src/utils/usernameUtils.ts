import { supabase } from '../lib/supabase';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

export const RESERVED_USERNAMES = [
  'admin',
  'api',
  'app',
  'www',
  'kllino',
  'supabase',
  'dashboard',
  'login',
  'signup',
  'auth',
  'book',
  'booking',
  'portal',
  'staff',
  'system',
  'root',
  'test',
  'demo',
];

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9\-_]{1,28}[a-z0-9]$/;

export function normalizeBusinessName(name: string): string {
  if (!name) return '';

  let normalized = name.toLowerCase();

  normalized = normalized.replace(/\s+/g, '-');

  normalized = normalized.replace(/[^a-z0-9\-_]/g, '');

  normalized = normalized.replace(/^[-_]+|[-_]+$/g, '');

  normalized = normalized.replace(/[-_]+/g, '-');

  normalized = normalized.substring(0, USERNAME_MAX_LENGTH);

  if (normalized.length < USERNAME_MIN_LENGTH) {
    return '';
  }

  return normalized;
}

export function isValidUsernameFormat(username: string): boolean {
  if (!username) return false;

  if (username.length < USERNAME_MIN_LENGTH || username.length > USERNAME_MAX_LENGTH) {
    return false;
  }

  if (!USERNAME_REGEX.test(username)) {
    return false;
  }

  if (RESERVED_USERNAMES.includes(username.toLowerCase())) {
    return false;
  }

  return true;
}

export async function checkUsernameAvailability(username: string): Promise<boolean> {
  if (!username || !isValidUsernameFormat(username)) {
    return false;
  }

  try {
    const { data, error } = await supabase.rpc('check_username_availability', {
      desired_username: username,
    });

    if (error) {
      console.error('Error checking username availability:', error);
      return false;
    }

    return data === true;
  } catch (error) {
    console.error('Error checking username availability:', error);
    return false;
  }
}

export function getValidationError(username: string): string | null {
  if (!username) {
    return 'Username é obrigatório';
  }

  if (username.length < USERNAME_MIN_LENGTH) {
    return `Username deve ter no mínimo ${USERNAME_MIN_LENGTH} caracteres`;
  }

  if (username.length > USERNAME_MAX_LENGTH) {
    return `Username deve ter no máximo ${USERNAME_MAX_LENGTH} caracteres`;
  }

  if (!/^[a-z0-9]/.test(username)) {
    return 'Username deve começar com letra ou número';
  }

  if (!/[a-z0-9]$/.test(username)) {
    return 'Username deve terminar com letra ou número';
  }

  if (!/^[a-z0-9\-_]+$/.test(username)) {
    return 'Username pode conter apenas letras minúsculas, números, hífens e underscores';
  }

  if (RESERVED_USERNAMES.includes(username.toLowerCase())) {
    return 'Este username está reservado';
  }

  return null;
}

export function isUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}
