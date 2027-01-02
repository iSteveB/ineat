import X from 'lucide-react-native/icons/x';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PremiumPreview } from '@/components/premium-preview';
import { COLORS } from '@/lib/colors';
import { PAYWALL_TITLES } from '@/lib/paywall';
import type { PaywallSource } from '@/lib/paywall';

/** Hauteurs de l'exemple, avec deux lignes ou une seule. */
const FULL_PREVIEW_HEIGHT = 168;
const COMPACT_PREVIEW_HEIGHT = 120;
/** Les espaces entre l'exemple, le titre, le contenu et le bas. */
const SPACING = 36;

interface PaywallLayoutProps {
  source: PaywallSource;
  title?: [string, string];
  /** Ce que l'offre apporte, sous le titre. */
  children: ReactNode;
  /** Le prix et les boutons, toujours visibles. */
  footer: ReactNode;
}

const getHeight = ({ nativeEvent }: LayoutChangeEvent): number =>
  nativeEvent.layout.height;

/** Ce que partagent l'essai gratuit et l'abonnement, en plein écran. */
export function PaywallLayout({
  source,
  title = PAYWALL_TITLES[source],
  children,
  footer,
}: PaywallLayoutProps): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [areaHeight, setAreaHeight] = useState<number>(0);
  const [titleHeight, setTitleHeight] = useState<number | null>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  // L'exemple ne s'affiche que si le reste tient sans défiler.
  const freeHeight: number =
    titleHeight === null || contentHeight === null
      ? 0
      : areaHeight - titleHeight - contentHeight - SPACING;

  return (
    <View
      className="flex-1 bg-[#fefaf3]"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 8 }}
    >
      <Pressable
        accessibilityLabel="Fermer"
        accessibilityRole="button"
        onPress={(): void =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        className="ml-2 size-11 items-center justify-center rounded-full active:opacity-60"
      >
        <X size={24} color={COLORS.neutral900} />
      </Pressable>

      <ScrollView
        className="flex-1"
        contentContainerClassName="grow justify-evenly gap-4 px-5 pb-1"
        onLayout={(event: LayoutChangeEvent): void =>
          setAreaHeight(getHeight(event))
        }
      >
        <View className="gap-4">
          {freeHeight >= COMPACT_PREVIEW_HEIGHT && (
            <PremiumPreview
              source={source}
              isCompact={freeHeight < FULL_PREVIEW_HEIGHT}
            />
          )}
          <Text
            accessibilityRole="header"
            onLayout={(event: LayoutChangeEvent): void =>
              setTitleHeight(getHeight(event))
            }
            className="text-center font-sans-bold text-[30px] leading-[36px] text-neutral-900"
          >
            {title[0]}
            {'\n'}
            <Text className="text-accent-600">{title[1]}</Text>
          </Text>
        </View>
        <View
          onLayout={(event: LayoutChangeEvent): void =>
            setContentHeight(getHeight(event))
          }
        >
          {children}
        </View>
      </ScrollView>

      <View className="gap-3 px-5 pt-2">{footer}</View>
    </View>
  );
}
