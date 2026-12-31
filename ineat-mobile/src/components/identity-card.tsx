import type { LucideIcon } from 'lucide-react-native';
import Camera from 'lucide-react-native/icons/camera';
import CreditCard from 'lucide-react-native/icons/credit-card';
import Crown from 'lucide-react-native/icons/crown';
import Pencil from 'lucide-react-native/icons/pencil';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import type { Profile } from '@/lib/profile';

interface IdentityCardProps {
  profile: Profile;
  onEdit: () => void;
  onEditPhoto: () => void;
}

/** Bandeau en haut du profil : qui vous êtes, et votre formule. */
export function IdentityCard({
  profile,
  onEdit,
  onEditPhoto,
}: IdentityCardProps): ReactElement {
  const name: string = `${profile.firstName} ${profile.lastName}`.trim();
  const isPremium: boolean = profile.effectivePlan === 'PREMIUM';
  const imports: number = profile.capabilities.driveImportsRemaining;
  const PlanIcon: LucideIcon = isPremium ? Crown : CreditCard;

  return (
    <View className="gap-4 rounded-lg bg-accent-700 p-4">
      <View className="flex-row items-center gap-4">
        <Pressable
          accessibilityLabel="Modifier la photo de profil"
          accessibilityRole="button"
          onPress={onEditPhoto}
          className="active:opacity-80"
        >
          <Avatar
            name={name}
            url={profile.avatarUrl}
            className="size-16 bg-brand-100"
            initialsClassName="font-sans-semibold text-xl text-brand-800"
          />
          <View className="absolute -bottom-1 -right-1 size-6 items-center justify-center rounded-full bg-surface">
            <Camera size={14} color={COLORS.accent700} />
          </View>
        </Pressable>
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
