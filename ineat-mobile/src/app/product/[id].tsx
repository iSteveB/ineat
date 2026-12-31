import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import CalendarX2 from 'lucide-react-native/icons/calendar-x-2';
import Heart from 'lucide-react-native/icons/heart';
import MapPin from 'lucide-react-native/icons/map-pin';
import Package from 'lucide-react-native/icons/package';
import PencilLine from 'lucide-react-native/icons/pencil-line';
import SearchX from 'lucide-react-native/icons/search-x';
import Trash2 from 'lucide-react-native/icons/trash-2';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ConsumeCard } from '@/components/consume-card';
import { EmptyState } from '@/components/empty-state';
import { ErrorNotice } from '@/components/error-notice';
import { ExpiryBadge } from '@/components/expiry-badge';
import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import { ScoreRow } from '@/components/score-row';
import { StockLotEditor } from '@/components/stock-lot-editor';
import { WidgetCard } from '@/components/widget-card';
import { detectAllergens } from '@/lib/allergens';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { formatCurrency, formatNumericDate } from '@/lib/format';
import {
  consumeProduct,
  formatQuantity,
  getExpiry,
  getStockItem,
  getStorages,
  NO_EXPIRY,
  NO_STORAGE_LABEL,
  removeStockLot,
  setFavorite,
  updateStockLot,
} from '@/lib/stock';
import type { Expiry, StockItem, StockLot, StockLotChanges } from '@/lib/stock';
import { useBottomInset } from '@/lib/use-keyboard';
import { KeyboardSpace } from '@/components/keyboard-space';

const NUTRISCORE_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'Excellentes qualités nutritionnelles'],
  ['B', 'Bonnes qualités nutritionnelles'],
  ['C', 'Qualités nutritionnelles moyennes'],
  ['D', 'Qualités nutritionnelles insuffisantes'],
  ['E', 'Mauvaises qualités nutritionnelles'],
]);

const ECOSCORE_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'Impact environnemental faible'],
  ['B', 'Impact environnemental limité'],
  ['C', 'Impact environnemental modéré'],
  ['D', 'Impact environnemental élevé'],
  ['E', 'Impact environnemental très élevé'],
]);

const NOVA_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['GROUP_1', 'Aliments non transformés ou transformés minimalement'],
  ['GROUP_2', 'Ingrédients culinaires transformés'],
  ['GROUP_3', 'Aliments transformés'],
  ['GROUP_4', 'Produits et boissons ultra-transformés'],
]);

const UNKNOWN_LABEL = 'Information non disponible';

interface PillProps {
  icon: LucideIcon;
  label: string;
}

function Pill({ icon: Icon, label }: PillProps): ReactElement {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1">
      <Icon size={16} color={COLORS.neutral900} />
      <Text className="font-sans-medium text-sm text-neutral-900">{label}</Text>
    </View>
  );
}

/** Open Food Facts entoure les allergènes de « _ » : ils passent en gras. */
function Ingredients({ text }: { text: string }): ReactElement {
  return (
    <Text className="font-sans text-base text-neutral-700">
      {text
        .split(/_([^_]+)_/)
        .map((part: string, index: number): ReactElement => (
          <Text
            key={index}
            className={
              index % 2 === 1 ? 'font-sans-bold text-neutral-900' : undefined
            }
          >
            {part}
          </Text>
        ))}
    </Text>
  );
}

export default function ProductScreen(): ReactElement {
  const router = useRouter();
  const bottomInset: number = useBottomInset();
  const { id } = useLocalSearchParams<{ id: string }>();
  // `undefined` pendant le chargement, `null` si le produit n'est plus là.
  const [item, setItem] = useState<StockItem | null | undefined>(undefined);
  const [editedLotId, setEditedLotId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadItem = useCallback(async (): Promise<void> => {
    try {
      setItem(await getStockItem(id));
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [id]);

  useEffect((): void => {
    void loadItem();
  }, [loadItem]);

  /** Une seule action à la fois ; son échec s'affiche en haut de la fiche. */
  const run = async (action: () => Promise<void>): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (actionError) {
      setError(getErrorMessage(actionError));
    } finally {
      setIsBusy(false);
    }
  };

  const toggleFavorite = (current: StockItem): Promise<void> =>
    run(async (): Promise<void> => {
      const isFavorite: boolean = !current.isFavorite;
      await setFavorite(current.id, isFavorite);
      setItem({ ...current, isFavorite });
    });

  const consume = (current: StockItem, quantity: number): Promise<void> =>
    run(async (): Promise<void> => {
      const remaining: number = await consumeProduct(current.id, quantity);
      if (remaining > 0) await loadItem();
      else router.back();
    });

  const saveLot = async (
    lotId: string,
    changes: StockLotChanges,
  ): Promise<void> => {
    await updateStockLot(lotId, changes);
    setEditedLotId(null);
    // Changer le rangement peut aussi changer une date estimée.
    await loadItem();
  };

  const confirmRemoval = (current: StockItem, lot: StockLot): void => {
    const isLast: boolean = current.lots.length === 1;
    Alert.alert(
      isLast ? `Supprimer ${current.product.name} ?` : 'Supprimer cet achat ?',
      isLast
        ? 'Il sera retiré de votre stock. Vous ne pourrez pas annuler.'
        : 'Les autres achats restent dans votre stock. Vous ne pourrez pas annuler.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: (): void =>
            void run(async (): Promise<void> => {
              await removeStockLot(lot.id);
              if (isLast) router.back();
              else await loadItem();
            }),
        },
      ],
    );
  };

  const renderLot = (
    current: StockItem,
    lot: StockLot,
    index: number,
    now: Date,
  ): ReactElement => {
    const { product } = current;
    const expiry: Expiry | null = getExpiry(
      lot.expiryDate,
      product.category?.slug,
      now,
    );
    const quantity: string = formatQuantity(lot.quantity, product.unitType);
    const details: [string, string][] = [
      ['Acheté le', formatNumericDate(lot.purchaseDate)],
      [
        'Péremption',
        lot.expiryDate
          ? `${formatNumericDate(lot.expiryDate)}${lot.expiryDateSource === 'ESTIMATED' ? ' (estimée)' : ''}`
          : (expiry?.label ?? 'Non renseignée'),
      ],
    ];
    if (lot.storageLocation) details.push(['Rangement', lot.storageLocation]);
    if (lot.notes) details.push(['Notes', lot.notes]);

    return (
      <View key={lot.id} className="rounded-md border border-neutral-200 p-3">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="flex-1 font-sans-medium text-base text-neutral-900">
            {current.lots.length > 1 ? `Achat ${index + 1}` : quantity}
            {current.lots.length > 1 && (
              <Text className="font-sans text-neutral-600">
                {` · ${quantity}`}
              </Text>
            )}
          </Text>
          <Text className="font-sans-medium text-sm text-neutral-900">
            {typeof lot.purchasePrice === 'number'
              ? formatCurrency(lot.purchasePrice)
              : 'Prix non renseigné'}
          </Text>
        </View>
        <View className="mt-2 gap-1">
          {details.map(([label, value]: [string, string]): ReactElement => (
            <View key={label} className="flex-row gap-3">
              <Text className="w-22 font-sans text-sm text-neutral-600">
                {label}
              </Text>
              <Text className="flex-1 font-sans text-sm text-neutral-900">
                {value}
              </Text>
            </View>
          ))}
        </View>
        <View className="mt-3 flex-row gap-2 border-t border-neutral-200 pt-3">
          <Button
            label="Modifier"
            icon={PencilLine}
            variant="secondary"
            size="sm"
            isDisabled={isBusy}
            onPress={(): void => setEditedLotId(lot.id)}
            className="flex-1"
          />
          <Button
            label="Supprimer"
            icon={Trash2}
            variant="error"
            size="sm"
            isDisabled={isBusy}
            onPress={(): void => confirmRemoval(current, lot)}
            className="flex-1"
          />
        </View>
      </View>
    );
  };

  const renderItem = (current: StockItem): ReactElement => {
    const { product, lots } = current;
    const now = new Date();
    const expiry: Expiry =
      getExpiry(current.expiryDate, product.category?.slug, now) ?? NO_EXPIRY;
    const allergens: string[] = product.ingredients
      ? detectAllergens(product.ingredients)
      : [];
    const totalPrice: number = lots.reduce(
      (total: number, { purchasePrice }: StockLot): number =>
        total + (purchasePrice ?? 0),
      0,
    );

    return (
      <>
        <View className="card gap-4 p-4">
          <ProductImage
            imageUrl={product.imageUrl}
            categorySlug={product.category?.slug}
            size="lg"
          />
          <View className="gap-3">
            <View>
              <Text
                accessibilityRole="header"
                className="type-h1 text-neutral-900"
              >
                {product.name}
              </Text>
              {product.brand ? (
                <Text className="font-sans text-base text-neutral-600">
                  {product.brand}
                </Text>
              ) : null}
            </View>
            <View className="flex-row flex-wrap gap-2">
              <Pill
                icon={Package}
                label={formatQuantity(current.quantity, product.unitType)}
              />
              {getStorages(current)
                .filter(
                  (storage: string): boolean => storage !== NO_STORAGE_LABEL,
                )
                .map((storage: string): ReactElement => (
                  <Pill key={storage} icon={MapPin} label={storage} />
                ))}
            </View>
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <ExpiryBadge expiry={expiry} />
              {current.expiryDate ? (
                <Text className="font-sans text-sm text-neutral-700">
                  {`Péremption le ${formatNumericDate(current.expiryDate)}`}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {expiry.level === 'EXPIRED' && (
          <View className="flex-row gap-3 rounded-lg bg-warning-50 p-4">
            <View className="pt-0.5">
              <CalendarX2 size={20} color={COLORS.warning700} />
            </View>
            <View className="flex-1 gap-1">
              <Text className="font-sans-medium text-base text-warning-700">
                Ce produit a dépassé sa date
              </Text>
              <Text className="font-sans text-sm text-neutral-700">
                Regardez l’emballage : s’il indique « à consommer de préférence
                avant », il est souvent encore bon. S’il indique « à consommer
                jusqu’au », mieux vaut ne pas le manger.
              </Text>
            </View>
          </View>
        )}

        <ConsumeCard
          available={current.quantity}
          unitType={product.unitType}
          isBusy={isBusy}
          onConsume={(quantity: number): Promise<void> =>
            consume(current, quantity)
          }
        />

        <WidgetCard title="Scores">
          <View className="flex-row items-center gap-4 pb-3">
            {product.nutriscore ? (
              <NutriScore score={product.nutriscore} />
            ) : (
              <Text className="rounded-md bg-neutral-100 px-3 py-2 font-sans-medium text-sm text-neutral-700">
                Nutri-Score inconnu
              </Text>
            )}
            <Text className="flex-1 font-sans text-sm text-neutral-700">
              {NUTRISCORE_LABELS.get(product.nutriscore ?? '') ?? UNKNOWN_LABEL}
            </Text>
          </View>
          <ScoreRow
            type="eco"
            title="Environnement"
            detail={
              ECOSCORE_LABELS.get(product.ecoscore ?? '') ?? UNKNOWN_LABEL
            }
            score={product.ecoscore}
          />
          <ScoreRow
            type="nova"
            title="Transformation (NOVA)"
            detail={NOVA_LABELS.get(product.novascore ?? '') ?? UNKNOWN_LABEL}
            score={product.novascore}
          />
        </WidgetCard>

        {product.ingredients ? (
          <WidgetCard
            title="Ingrédients"
            subtitle="Par ordre décroissant de poids dans le produit."
          >
            <Ingredients text={product.ingredients} />
            {allergens.length > 0 && (
              <View className="mt-4 flex-row gap-2 rounded-md bg-warning-50 p-3">
                <View className="pt-0.5">
                  <TriangleAlert size={16} color={COLORS.warning700} />
                </View>
                <Text className="flex-1 font-sans text-sm text-warning-700">
                  <Text className="font-sans-medium">
                    {'Allergènes possibles : '}
                  </Text>
                  {`${allergens.join(', ')}. `}
                  <Text className="text-neutral-700">
                    Vérifiez toujours l’étiquette.
                  </Text>
                </Text>
              </View>
            )}
          </WidgetCard>
        ) : null}

        <WidgetCard
          title="Achats"
          subtitle={
            lots.length > 1
              ? [
                  `${lots.length} achats`,
                  `${formatQuantity(current.quantity, product.unitType)} au total`,
                  totalPrice > 0 ? formatCurrency(totalPrice) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
        >
          <View className="gap-3">
            {lots.map((lot: StockLot, index: number): ReactElement =>
              renderLot(current, lot, index, now),
            )}
          </View>
        </WidgetCard>
      </>
    );
  };

  const editedLot: StockLot | undefined = item?.lots.find(
    (lot: StockLot): boolean => lot.id === editedLotId,
  );

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <View className="flex-row items-center justify-between gap-3">
          <BackLink label="Retour" />
          {item ? (
            <Pressable
              accessibilityLabel="Favori"
              accessibilityRole="switch"
              accessibilityState={{
                checked: item.isFavorite,
                disabled: isBusy,
              }}
              disabled={isBusy}
              onPress={(): void => void toggleFavorite(item)}
              className={`size-11 items-center justify-center rounded-md border bg-surface shadow-xs active:bg-neutral-100 disabled:opacity-50 ${
                item.isFavorite ? 'border-danger-600' : 'border-neutral-300'
              }`}
            >
              <Heart
                size={20}
                color={item.isFavorite ? COLORS.danger600 : COLORS.neutral900}
                fill={item.isFavorite ? COLORS.danger600 : 'none'}
              />
            </Pressable>
          ) : null}
        </View>

        {error !== null && (
          <ErrorNotice
            message={error}
            onRetry={
              item === undefined
                ? (): void => {
                    setError(null);
                    void loadItem();
                  }
                : undefined
            }
          />
        )}
        {item === undefined && error === null && (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        )}
        {item === null && (
          <EmptyState
            icon={SearchX}
            title="Produit introuvable"
            description="Il a peut-être déjà été retiré de votre stock."
          />
        )}
        {item ? renderItem(item) : null}
      </ScrollView>

      {item && editedLot !== undefined && (
        <StockLotEditor
          lot={editedLot}
          unitType={item.product.unitType}
          onClose={(): void => setEditedLotId(null)}
          onSave={(changes: StockLotChanges): Promise<void> =>
            saveLot(editedLot.id, changes)
          }
        />
      )}
    </KeyboardSpace>
  );
}
