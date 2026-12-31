import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentRef, ReactElement, ReactNode } from 'react';
import { View } from 'react-native';

import { useKeyboardTop } from '@/lib/use-keyboard';

/**
 * Page qui se réduit quand le clavier s'ouvre, pour que le champ touché reste
 * visible. La partie cachée est mesurée : elle est nulle si le système a déjà
 * réduit la fenêtre.
 */
export function KeyboardSpace({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop: number | null = useKeyboardTop();
  const [hiddenHeight, setHiddenHeight] = useState<number>(0);

  const measure = useCallback((): void => {
    if (keyboardTop === null) {
      setHiddenHeight(0);
      return;
    }
    viewRef.current?.measureInWindow(
      (_x: number, y: number, _width: number, height: number): void =>
        setHiddenHeight(Math.max(0, y + height - keyboardTop)),
    );
  }, [keyboardTop]);

  useLayoutEffect(measure, [measure]);

  return (
    <View
      ref={viewRef}
      onLayout={measure}
      className="flex-1 bg-canvas"
      style={{ paddingBottom: hiddenHeight }}
    >
      {children}
    </View>
  );
}
