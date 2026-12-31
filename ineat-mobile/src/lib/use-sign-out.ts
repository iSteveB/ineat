import { useState } from 'react';

import { authClient } from '@/lib/auth-client';

const SIGN_OUT_ERROR = 'Déconnexion impossible. Réessayez.';

interface SignOut {
  isSigningOut: boolean;
  error: string | null;
  clearError: () => void;
  /** Vrai quand la session est bien fermée : l'app revient alors à la connexion. */
  signOut: () => Promise<boolean>;
}

export const useSignOut = (): SignOut => {
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const signOut = async (): Promise<boolean> => {
    setIsSigningOut(true);
    setError(null);
    try {
      const { error: signOutError } = await authClient.signOut();
      if (!signOutError) return true;
      setError(SIGN_OUT_ERROR);
    } catch {
      setError(SIGN_OUT_ERROR);
    } finally {
      setIsSigningOut(false);
    }
    return false;
  };

  return {
    isSigningOut,
    error,
    clearError: (): void => setError(null),
    signOut,
  };
};
