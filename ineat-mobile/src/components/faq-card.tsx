import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import type { FaqItem, FaqSection } from '@/lib/faq';

/** Questions d'un thème. Une seule réponse est ouverte à la fois. */
export function FaqCard({ title, items }: FaqSection): ReactElement {
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);

  return (
    <View className="card px-4 pb-1 pt-4">
      <Text accessibilityRole="header" className="type-h3 text-neutral-900">
        {title}
      </Text>
      {items.map(
        ({ question, answer }: FaqItem, index: number): ReactElement => {
          const isOpen: boolean = question === openQuestion;
          const Icon = isOpen ? ChevronUp : ChevronDown;
          return (
            <View
              key={question}
              className={index === 0 ? '' : 'border-t border-neutral-200'}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={(): void => setOpenQuestion(isOpen ? null : question)}
                className="flex-row items-center gap-3 py-3.5 active:opacity-60"
              >
                <Text className="flex-1 font-sans-medium text-base text-neutral-900">
                  {question}
                </Text>
                <Icon size={20} color={COLORS.neutral500} />
              </Pressable>
              {isOpen && (
                <Text className="pb-4 font-sans text-base text-neutral-700">
                  {answer}
                </Text>
              )}
            </View>
          );
        },
      )}
    </View>
  );
}
