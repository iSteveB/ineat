import type { LucideIcon } from 'lucide-react-native';
import CreditCard from 'lucide-react-native/icons/credit-card';
import Crown from 'lucide-react-native/icons/crown';
import Pencil from 'lucide-react-native/icons/pencil';
import type { ReactElement } from 'react';
import { Image, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import { getInitials } from '@/lib/profile';
import type { Profile } from '@/lib/profile';

interface IdentityCardProps {
  profile: Profile;
  onEdit: () => void;
}

/** Bandeau en haut du profil : qui vous êtes, et votre formule. */
export function IdentityCard({
  profile,
  onEdit,
}: IdentityCardProps): ReactElement {
  const name: string = `${profile.firstName} ${profile.lastName}`.trim();
  const isPremium: boolean = profile.effectivePlan === 'PREMIUM';
  const imports: number = profile.capabilities.driveImportsRemaining;
  const PlanIcon: LucideIcon = isPremium ? Crown : CreditCard;

  return (
    <View className="gap-4 rounded-lg bg-accent-700 p-4">
      <View className="flex-row items-center gap-4">
        <View className="size-16 items-center justify-center overflow-hidden rounded-full bg-brand-100">
          {profile.avatarUrl ? (
            <Image
              source={{ uri: profile.avatarUrl }}
              accessibilityIgnoresInvertColors
              accessibilityLabel="Photo de profil"
              className="size-full"
            />
          ) : (
            <Text
              allowFontScaling={false}
              className="font-sans-semibold text-xl text-brand-800"
            >
              {getInitials(name)}
            </Text>
          )}
        </View>
        <View className="flex-1">
          <Text accessibilityRole="header" className="type-h2 text-surface">
            {name}
          </Text>
          <Text numberOfLines={1} className="font-sans text-sm text-accent-100">
            {profile.email}
          </Text>
        </View>
        <Button
          label="Modifier mes informations"
          icon={Pencil}
          variant="secondary"
          isIconOnly
          onPress={onEdit}
        />
      </View>
      <View className="flex-row items-center gap-2 rounded-md bg-accent-800 px-3 py-2.5">
        <PlanIcon size={20} color={COLORS.brand300} />
        <Text className="flex-1 font-sans-medium text-sm text-surface">
          {isPremium ? 'Formule Premium' : 'Formule gratuite'}
        </Text>
        {isPremium && (
          <Text className="font-sans text-sm text-accent-100">
            {`${imports} ${plural(imports, 'import restant', 'imports restants')}`}
          </Text>
        )}
      </View>
    </View>
  );
}
