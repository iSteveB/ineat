import type { ReactElement } from 'react';
import { Image, Text, View } from 'react-native';

import { getInitials } from '@/lib/profile';

interface AvatarProps {
  name: string;
  url: string | null | undefined;
  /** Taille et couleur du rond. */
  className: string;
  initialsClassName: string;
}

/** Photo du compte, ou ses initiales. Décoratif : le nom est écrit à côté. */
export function Avatar({
  name,
  url,
  className,
  initialsClassName,
}: AvatarProps): ReactElement {
  return (
    <View
      className={`items-center justify-center overflow-hidden rounded-full ${className}`}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          accessibilityIgnoresInvertColors
          className="size-full"
        />
      ) : (
        <Text allowFontScaling={false} className={initialsClassName}>
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}
