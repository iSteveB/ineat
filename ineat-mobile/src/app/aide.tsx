import type { ReactElement } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { BackLink } from '@/components/back-link';
import { ContactCard } from '@/components/contact-card';
import { FaqCard } from '@/components/faq-card';
import { KeyboardSpace } from '@/components/keyboard-space';
import { useProfile } from '@/components/profile-provider';
import { authClient } from '@/lib/auth-client';
import { FAQ_SECTIONS } from '@/lib/faq';
import type { FaqSection } from '@/lib/faq';
import { useBottomInset } from '@/lib/use-keyboard';

export default function HelpScreen(): ReactElement {
  const bottomInset: number = useBottomInset();
  const { profile } = useProfile();
  const { data: session } = authClient.useSession();

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Aide
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Les réponses aux questions courantes, et l’équipe InEat si besoin.
          </Text>
        </View>

        <Text
          accessibilityRole="header"
          className="type-h2 mt-2 text-neutral-900"
        >
          Questions fréquentes
        </Text>
        {FAQ_SECTIONS.map((section: FaqSection): ReactElement => (
          <FaqCard key={section.title} {...section} />
        ))}

        <ContactCard email={profile?.email ?? session?.user.email ?? ''} />
      </ScrollView>
    </KeyboardSpace>
  );
}
