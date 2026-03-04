import { useState, useEffect, useCallback } from 'react';
import {
  isValidUsernameFormat,
  checkUsernameAvailability,
  getValidationError,
} from '../utils/usernameUtils';

interface UseUsernameValidationReturn {
  isValid: boolean;
  isAvailable: boolean | null;
  isChecking: boolean;
  error: string | null;
  checkUsername: (username: string) => void;
}

let debounceTimer: NodeJS.Timeout | null = null;

export function useUsernameValidation(
  initialUsername?: string,
  debounceMs: number = 500
): UseUsernameValidationReturn {
  const [isValid, setIsValid] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkUsername = useCallback(
    (username: string) => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      const validationError = getValidationError(username);
      setError(validationError);

      if (validationError) {
        setIsValid(false);
        setIsAvailable(null);
        setIsChecking(false);
        return;
      }

      if (!isValidUsernameFormat(username)) {
        setIsValid(false);
        setIsAvailable(null);
        setIsChecking(false);
        return;
      }

      setIsValid(true);
      setIsChecking(true);
      setIsAvailable(null);

      debounceTimer = setTimeout(async () => {
        try {
          const available = await checkUsernameAvailability(username);
          setIsAvailable(available);
          if (!available) {
            setError('Este username já está em uso');
          }
        } catch (err) {
          console.error('Error checking username:', err);
          setError('Erro ao verificar disponibilidade');
          setIsAvailable(false);
        } finally {
          setIsChecking(false);
        }
      }, debounceMs);
    },
    [debounceMs]
  );

  useEffect(() => {
    if (initialUsername) {
      checkUsername(initialUsername);
    }
  }, []);

  return {
    isValid,
    isAvailable,
    isChecking,
    error,
    checkUsername,
  };
}
