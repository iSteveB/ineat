import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';

import { Button } from '@/components/button';

/** Retour à l'écran précédent, en haut d'une page. */
export function BackLink({ label }: { label: string }): ReactElement {
  const router = useRouter();
  return (
    <Button
      label={label}
      icon={ArrowLeft}
      variant="ghost"
      onPress={(): void =>
        router.canGoBack() ? router.back() : router.replace('/')
      }
      className="-ml-3 self-start"
    />
  );
}
