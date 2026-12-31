import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** Remplace l'action du bouton retour d'Android tant que `isActive` est vrai. */
export const useAndroidBack = (isActive: boolean, onBack: () => void): void => {
  useEffect((): (() => void) | undefined => {
    if (!isActive) return undefined;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      (): boolean => {
        onBack();
        return true;
      },
    );
    return (): void => subscription.remove();
  }, [isActive, onBack]);
};
