import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import type { EmitterSubscription, KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Position du haut du clavier à l'écran, `null` quand il est fermé. */
export const useKeyboardTop = (): number | null => {
  const [top, setTop] = useState<number | null>((): number | null =>
    // L'écran peut s'ouvrir alors que le clavier est déjà affiché.
    Keyboard.isVisible() ? (Keyboard.metrics()?.screenY ?? null) : null,
  );

  useEffect((): (() => void) => {
    const isIos: boolean = Platform.OS === 'ios';
    const handleShow = (event: KeyboardEvent): void => {
      if (isIos) Keyboard.scheduleLayoutAnimation(event);
      setTop(event.endCoordinates.screenY);
    };
    const handleHide = (event: KeyboardEvent): void => {
      if (isIos) Keyboard.scheduleLayoutAnimation(event);
      setTop(null);
    };
    // iOS prévient avant l'animation du clavier, Android seulement après.
    const subscriptions: EmitterSubscription[] = [
      Keyboard.addListener(
        isIos ? 'keyboardWillShow' : 'keyboardDidShow',
        handleShow,
      ),
      Keyboard.addListener(
        isIos ? 'keyboardWillHide' : 'keyboardDidHide',
        handleHide,
      ),
    ];
    return (): void =>
      subscriptions.forEach((subscription: EmitterSubscription): void =>
        subscription.remove(),
      );
  }, []);

  return top;
};

/**
 * Marge à garder pour la barre du système. Nulle quand le clavier est ouvert :
 * il recouvre cette barre, et Android compte alors sa hauteur dans la marge.
 */
export const useBottomInset = (): number => {
  const { bottom } = useSafeAreaInsets();
  return useKeyboardTop() === null ? bottom : 0;
};
