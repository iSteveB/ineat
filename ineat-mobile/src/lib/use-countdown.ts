import { useEffect, useState } from 'react';

interface Countdown {
  seconds: number;
  restart: () => void;
}

/** Compte à rebours en secondes, lancé dès l'ouverture si `isStarted`. */
export const useCountdown = (
  duration: number,
  isStarted: boolean,
): Countdown => {
  const [seconds, setSeconds] = useState<number>(isStarted ? duration : 0);

  useEffect((): (() => void) | undefined => {
    if (seconds === 0) return undefined;
    const timer = setTimeout((): void => setSeconds(seconds - 1), 1000);
    return (): void => clearTimeout(timer);
  }, [seconds]);

  return { seconds, restart: (): void => setSeconds(duration) };
};
