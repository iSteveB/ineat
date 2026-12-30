import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConsumeCard } from '@/components/consume-card';
import { ExpiryBadge } from '@/components/expiry-badge';
import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import { StockLotEditor } from '@/components/stock-lot-editor';
import { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatFullDate } from '@/lib/format';
import {
  consumeProduct,
  formatQuantity,
  getExpiry,
  getStockItem,
  removeStockLot,
  setFavorite,
  updateStockLot,
} from '@/lib/stock';
import type { Expiry, StockItem, StockLot, StockLotChanges } from '@/lib/stock';

const ECOSCORE_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'Impact environnemental faible'],
  ['B', 'Impact environnemental limité'],
  ['C', 'Impact environnemental modéré'],
  ['D', 'Impact environnemental élevé'],
  ['E', 'Impact environnemental très élevé'],
]);

const NOVA_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['GROUP_1', 'Aliment peu ou pas transformé'],
  ['GROUP_2', 'Ingrédient culinaire transformé'],
  ['GROUP_3', 'Aliment transformé'],
  ['GROUP_4', 'Aliment ultra-transformé'],
]);

interface CardProps {
  title: string;
  children: ReactNode;
}

function Card({ title, children }: CardProps): ReactElement {
  return (
    <View className="gap-3 rounded-lg border border-neutral-200 bg-surface p-4">
      <Text
        accessibilityRole="header"
        className="font-sans-bold text-xl text-neutral-900"
      >
        {title}
      </Text>
      {children}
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
  const insets = useSafeAreaInsets();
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
    now: Date,
  ): ReactElement => {
    const { product } = current;
    const expiry: Expiry | null = getExpiry(
      lot.expiryDate,
      product.category?.slug,
      now,
    );
    const details: [string, string][] = [
      ['Acheté le', formatFullDate(lot.purchaseDate)],
      [
        'Péremption',
        lot.expiryDate
          ? `${formatFullDate(lot.expiryDate)}${lot.expiryDateSource === 'ESTIMATED' ? ' (estimée)' : ''}`
          : (expiry?.label ?? 'Non renseignée'),
      ],
      ['Rangement', lot.storageLocation || 'Non renseigné'],
      [
        'Prix payé',
        typeof lot.purchasePrice === 'number'
          ? formatCurrency(lot.purchasePrice)
          : 'Non renseigné',
      ],
    ];
    if (lot.notes) details.push(['Notes', lot.notes]);

    return (
      <View
        key={lot.id}
        className="gap-3 rounded-md border border-neutral-200 p-3"
      >
        <View className="min-h-7 flex-row items-center justify-between gap-3">
          <Text className="font-sans-medium text-base text-neutral-900">
            {formatQuantity(lot.quantity, product.unitType)}
          </Text>
          {expiry !== null && <ExpiryBadge expiry={expiry} />}
        </View>
        <View className="gap-1">
          {details.map(([label, value]: [string, string]): ReactElement => (
            <View key={label} className="flex-row gap-3">
              <Text className="w-24 font-sans text-sm text-neutral-600">
                {label}
              </Text>
              <Text className="flex-1 font-sans text-sm text-neutral-900">
                {value}
              </Text>
            </View>
          ))}
        </View>
        <View className="flex-row gap-2">
          <Pressable
            accessibilityRole="button"
            disabled={isBusy}
            onPress={(): void => setEditedLotId(lot.id)}
            className="h-11 flex-1 items-center justify-center rounded-md border border-neutral-300 bg-surface active:bg-neutral-100 disabled:opacity-50"
          >
            <Text className="font-sans-medium text-sm text-neutral-900">
              Modifier
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isBusy}
            onPress={(): void => confirmRemoval(current, lot)}
            className="h-11 flex-1 items-center justify-center rounded-md border border-danger-600 bg-surface active:bg-danger-50 disabled:opacity-50"
          >
            <Text className="font-sans-medium text-sm text-danger-700">
              Supprimer
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderItem = (current: StockItem): ReactElement => {
    const { product } = current;
    const now = new Date();
    const expiry: Expiry | null = getExpiry(
      current.expiryDate,
      product.category?.slug,
      now,
    );
    const ecoscoreLabel: string | undefined = ECOSCORE_LABELS.get(
      product.ecoscore ?? '',
    );
    const novaLabel: string | undefined = NOVA_LABELS.get(
      product.novascore ?? '',
    );
    const hasScores: boolean =
      Boolean(product.nutriscore) ||
      ecoscoreLabel !== undefined ||
      novaLabel !== undefined;

    return (
      <>
        <View className="flex-row items-center gap-4 px-2">
          <ProductImage
            name={product.name}
            imageUrl={product.imageUrl}
            isLarge
          />
          <View className="flex-1 items-start gap-1">
            <Text
              accessibilityRole="header"
              className="font-sans-bold text-xl text-neutral-900"
            >
              {product.name}
            </Text>
            {product.brand ? (
              <Text className="font-sans text-base text-neutral-600">
                {product.brand}
              </Text>
            ) : null}
            <Text className="font-sans-medium text-base text-neutral-900">
              {`${formatQuantity(current.quantity, product.unitType)} en stock`}
            </Text>
            {expiry !== null && <ExpiryBadge expiry={expiry} />}
          </View>
        </View>

        {expiry?.level === 'EXPIRED' && (
          <View className="gap-1 rounded-lg bg-warning-50 p-4">
            <Text className="font-sans-medium text-base text-warning-700">
              Ce produit a dépassé sa date
            </Text>
            <Text className="font-sans text-sm text-warning-700">
              Regardez l’emballage : s’il indique « à consommer de préférence
              avant », il est souvent encore bon. S’il indique « à consommer
              jusqu’au », mieux vaut ne pas le manger.
            </Text>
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

        <Card
          title={
            current.lots.length === 1
              ? 'Votre achat'
              : `Vos ${current.lots.length} achats`
          }
        >
          {current.lots.map((lot: StockLot): ReactElement =>
            renderLot(current, lot, now),
          )}
        </Card>

        {hasScores && (
          <Card title="Scores">
            {product.nutriscore ? (
              <View className="flex-row">
                <NutriScore score={product.nutriscore} />
              </View>
            ) : null}
            {ecoscoreLabel !== undefined && (
              <Text className="font-sans text-base text-neutral-700">
                {`${ecoscoreLabel} (Eco-Score ${product.ecoscore})`}
              </Text>
            )}
            {novaLabel !== undefined && (
              <Text className="font-sans text-base text-neutral-700">
                {`${novaLabel} (NOVA ${product.novascore?.slice(-1)})`}
              </Text>
            )}
          </Card>
        )}

        {product.ingredients ? (
          <Card title="Ingrédients">
            <Ingredients text={product.ingredients} />
          </Card>
        ) : null}
      </>
    );
  };

  const editedLot: StockLot | undefined = item?.lots.find(
    (lot: StockLot): boolean => lot.id === editedLotId,
  );

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View className="h-12 flex-row items-center justify-between px-3">
        <Pressable
          accessibilityRole="button"
          onPress={(): void => router.back()}
          className="h-12 justify-center px-3"
        >
          <Text className="font-sans-medium text-base text-accent-700">
            Retour
          </Text>
        </Pressable>
        {item ? (
          <Pressable
            accessibilityLabel="Favori"
            accessibilityRole="switch"
            accessibilityState={{ checked: item.isFavorite, disabled: isBusy }}
            disabled={isBusy}
            onPress={(): void => void toggleFavorite(item)}
            className="size-12 items-center justify-center"
          >
            <Text
              className={`text-3xl ${item.isFavorite ? 'text-danger-600' : 'text-neutral-500'}`}
            >
              {item.isFavorite ? '♥' : '♡'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {error !== null && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mx-6 mb-3 rounded-md bg-danger-50 p-3"
        >
          <Text className="font-sans text-base text-danger-700">{error}</Text>
        </View>
      )}

      {item === undefined && (
        <View className="flex-1 items-center justify-center px-6">
          {error === null ? (
            <ActivityIndicator size="large" color="#1e7a4c" />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={(): void => {
                setError(null);
                void loadItem();
              }}
              className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
            >
              <Text className="font-sans-medium text-base text-surface">
                Réessayer
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {item === null && (
        <View className="flex-1 justify-center gap-2 px-6">
          <Text
            accessibilityRole="header"
            className="text-center font-sans-bold text-xl text-neutral-900"
          >
            Produit introuvable
          </Text>
          <Text className="text-center font-sans text-base text-neutral-600">
            Il a peut-être déjà été retiré de votre stock.
          </Text>
        </View>
      )}

      {item ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-4 px-4"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          {renderItem(item)}
        </ScrollView>
      ) : null}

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
    </View>
  );
}
