import { useLocalSearchParams, useRouter } from 'expo-router';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Package from 'lucide-react-native/icons/package';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, SectionList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorNotice } from '@/components/error-notice';
import { InvoiceItemEditor } from '@/components/invoice-item-editor';
import { InvoiceItemRow } from '@/components/invoice-item-row';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { countProducts, formatDate } from '@/lib/format';
import {
  addItemsToStock,
  canBeAdded,
  changeQuantity,
  dismissInvoice,
  getInvoice,
  listCategories,
  needsCategory,
  needsReview,
  retryProductSearch,
  updateInvoiceItem,
} from '@/lib/invoice-review';
import type {
  Category,
  Invoice,
  InvoiceItem,
  InvoiceItemChanges,
} from '@/lib/invoice-review';

interface ItemSection {
  title: string;
  data: InvoiceItem[];
}

const SAVE_DELAY_MS = 600;

export default function InvoiceReviewScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const pendingChangesRef = useRef<Map<string, InvoiceItemChanges>>(new Map());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef<Promise<void>>(Promise.resolve());
  const hasLoadedRef = useRef<boolean>(false);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  // Figé au chargement, pour qu'une ligne ne change pas de place sous le doigt.
  const [reviewIds, setReviewIds] = useState<Set<string>>(new Set());
  const [categoryIds, setCategoryIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editedId, setEditedId] = useState<string | null>(null);
  const [searchingId, setSearchingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const [isRemoved, setIsRemoved] = useState<boolean>(false);
  const [removalError, setRemovalError] = useState<string | null>(null);
  const [addedCount, setAddedCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const loadInvoice = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const latest: Invoice = await getInvoice(id);
      const items: InvoiceItem[] = latest.items.filter(
        ({ validated }: InvoiceItem): boolean => !validated,
      );
      const toReview: InvoiceItem[] = items.filter(needsReview);
      const withoutCategory: InvoiceItem[] = items.filter(needsCategory);
      setInvoice({ ...latest, items });
      setReviewIds(
        new Set(toReview.map((item: InvoiceItem): string => item.id)),
      );
      setCategoryIds(
        new Set(withoutCategory.map((item: InvoiceItem): string => item.id)),
      );
      // Les lignes sûres sont cochées à l'ouverture. Ensuite, un rechargement
      // garde les choix de l'utilisateur.
      const isFirstLoad: boolean = !hasLoadedRef.current;
      hasLoadedRef.current = true;
      setSelectedIds(
        (current: Set<string>): Set<string> =>
          new Set(
            items
              .filter((item: InvoiceItem): boolean =>
                isFirstLoad
                  ? !needsReview(item)
                  : current.has(item.id) && canBeAdded(item),
              )
              .map((item: InvoiceItem): string => item.id),
          ),
      );
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [id]);

  useEffect((): void => {
    void loadInvoice();
  }, [loadInvoice]);

  useEffect((): void => {
    listCategories().then(setCategories, (categoryError: unknown): void =>
      setError(getErrorMessage(categoryError)),
    );
  }, []);

  // Les envois se suivent, pour que la dernière modification l'emporte.
  const flushChanges = useCallback((): Promise<void> => {
    if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    const changes: [string, InvoiceItemChanges][] = [
      ...pendingChangesRef.current,
    ];
    pendingChangesRef.current.clear();

    const save = async (): Promise<void> => {
      for (const [itemId, itemChanges] of changes) {
        await updateInvoiceItem(id, itemId, itemChanges);
      }
    };
    const saving: Promise<void> = savingRef.current.then(save);
    savingRef.current = saving.catch((): void => undefined);
    return saving;
  }, [id]);

  const saveInBackground = useCallback((): void => {
    flushChanges().catch(async (saveError: unknown): Promise<void> => {
      // L'écran reprend ce que le backend a vraiment enregistré.
      await loadInvoice();
      setError(getErrorMessage(saveError));
    });
  }, [flushChanges, loadInvoice]);

  useEffect(
    (): (() => void) => (): void => {
      // Écran quitté juste après une modification : elle est quand même envoyée.
      if (pendingChangesRef.current.size > 0) {
        flushChanges().catch((): void => undefined);
      }
    },
    [flushChanges],
  );

  const replaceItem = (updated: InvoiceItem): void => {
    setInvoice((current: Invoice | null): Invoice | null =>
      current === null
        ? null
        : {
            ...current,
            items: current.items.map((item: InvoiceItem): InvoiceItem =>
              item.id === updated.id ? updated : item,
            ),
          },
    );
  };

  const setSelected = (itemId: string, isSelected: boolean): void => {
    setSelectedIds((current: Set<string>): Set<string> => {
      const next = new Set<string>(current);
      if (isSelected) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
  };

  const changeItem = (item: InvoiceItem, changes: InvoiceItemChanges): void => {
    const updated: InvoiceItem = {
      ...item,
      ...changes,
      productFormConfirmed:
        changes.productForm !== undefined || item.productFormConfirmed,
    };
    setError(null);
    replaceItem(updated);
    // Le dernier choix manquant coche la ligne.
    if (!canBeAdded(item) && canBeAdded(updated)) setSelected(item.id, true);

    pendingChangesRef.current.set(item.id, {
      ...pendingChangesRef.current.get(item.id),
      ...changes,
    });
    if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(saveInBackground, SAVE_DELAY_MS);
  };

  /** Enregistre la fiche ; en cas d'échec, elle reste ouverte avec l'erreur. */
  const saveEdits = async (
    item: InvoiceItem,
    changes: InvoiceItemChanges,
  ): Promise<void> => {
    await flushChanges();
    await updateInvoiceItem(id, item.id, changes);
    const updated: InvoiceItem = {
      ...item,
      ...changes,
      expiryDateSource:
        changes.expiryDate === undefined ? item.expiryDateSource : 'MANUAL',
    };
    replaceItem(updated);
    if (!canBeAdded(item) && canBeAdded(updated)) setSelected(item.id, true);
    setEditedId(null);
  };

  const retrySearch = async (item: InvoiceItem): Promise<void> => {
    setSearchingId(item.id);
    setError(null);
    try {
      const updated: InvoiceItem = await retryProductSearch(id, item.id);
      replaceItem(updated);
      if (canBeAdded(updated)) setSelected(item.id, true);
    } catch (searchError) {
      setError(getErrorMessage(searchError));
    } finally {
      setSearchingId(null);
    }
  };

  const addToStock = async (): Promise<void> => {
    setIsAdding(true);
    setError(null);
    try {
      await flushChanges();
      const count: number = await addItemsToStock(id, [...selectedIds]);
      setAddedCount((current: number): number => current + count);
      await loadInvoice();
    } catch (addError) {
      setError(getErrorMessage(addError));
    } finally {
      setIsAdding(false);
    }
  };

  const removeList = async (): Promise<void> => {
    setIsRemoving(true);
    setRemovalError(null);
    try {
      await dismissInvoice(id);
      // Les corrections en attente n'ont plus d'utilité.
      if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
      pendingChangesRef.current.clear();
      setError(null);
      setIsConfirmOpen(false);
      setIsRemoved(true);
    } catch (removeError) {
      setRemovalError(getErrorMessage(removeError));
    } finally {
      setIsRemoving(false);
    }
  };

  const items: InvoiceItem[] = isRemoved ? [] : (invoice?.items ?? []);
  const sections: ItemSection[] = [
    {
      title: 'À vérifier',
      data: items.filter(({ id: itemId }: InvoiceItem): boolean =>
        reviewIds.has(itemId),
      ),
    },
    {
      title: 'Prêts à ajouter',
      data: items.filter(
        ({ id: itemId }: InvoiceItem): boolean => !reviewIds.has(itemId),
      ),
    },
  ].filter(({ data }: ItemSection): boolean => data.length > 0);
  const editedItem: InvoiceItem | undefined = items.find(
    ({ id: itemId }: InvoiceItem): boolean => itemId === editedId,
  );
  const isDone: boolean = invoice !== null && items.length === 0;
  const subtitle: string = [
    invoice?.purchaseDate ? formatDate(invoice.purchaseDate) : '',
    items.length > 0 ? countProducts(items.length) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      className="flex-1 bg-canvas"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="flex-row items-center justify-between px-4 pt-2">
        <BackLink label="Retour" />
        {items.length > 0 && (
          <Button
            label="Supprimer la liste"
            icon={Trash2}
            variant="ghost"
            size="sm"
            isDisabled={isAdding}
            onPress={(): void => {
              setRemovalError(null);
              setIsConfirmOpen(true);
            }}
          />
        )}
      </View>

      {error !== null && (
        <ErrorNotice
          message={error}
          onRetry={invoice === null ? loadInvoice : undefined}
          className="mx-4 mb-3"
        />
      )}

      {invoice === null && error === null && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={COLORS.accent600} />
        </View>
      )}

      {isDone && (
        <View className="flex-1 justify-center px-4">
          <View className="card items-center gap-3 px-6 py-12">
            <View className="size-14 items-center justify-center rounded-lg bg-success-50">
              <CircleCheck size={28} color={COLORS.success700} />
            </View>
            <Text
              accessibilityRole="header"
              className="type-h2 text-center text-neutral-900"
            >
              {isRemoved ? 'Liste supprimée' : 'Vos courses sont rangées'}
            </Text>
            <Text className="text-center font-sans text-base text-neutral-700">
              {isRemoved
                ? 'Les produits qui restaient n’ont pas été ajoutés à votre stock.'
                : addedCount === 0
                  ? 'Tous les produits de cette facture sont déjà traités.'
                  : `${countProducts(addedCount)} ${addedCount === 1 ? 'ajouté' : 'ajoutés'} à votre stock.`}
            </Text>
            <View className="mt-2 gap-3 self-stretch">
              <Button
                label="Voir mon stock"
                icon={Package}
                onPress={(): void => router.dismissTo('/stock')}
              />
              <Button
                label="Terminer"
                variant="secondary"
                onPress={(): void => router.back()}
              />
            </View>
          </View>
        </View>
      )}

      {items.length > 0 && (
        <>
          <SectionList<InvoiceItem, ItemSection>
            sections={sections}
            keyExtractor={(item: InvoiceItem): string => item.id}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
            ListHeaderComponent={
              <View className="pb-2">
                <Text
                  accessibilityRole="header"
                  className="type-h1 text-neutral-900"
                >
                  {invoice?.merchantName ?? 'Vos courses'}
                </Text>
                <Text className="font-sans text-base text-neutral-600">
                  {subtitle}
                </Text>
                {addedCount > 0 && (
                  <Text className="font-sans text-base text-success-700">
                    {`${countProducts(addedCount)} déjà ${addedCount === 1 ? 'ajouté' : 'ajoutés'} à votre stock.`}
                  </Text>
                )}
              </View>
            }
            renderSectionHeader={({
              section,
            }: {
              section: ItemSection;
            }): ReactElement => (
              <Text
                accessibilityRole="header"
                className="type-h2 pb-3 pt-3 text-neutral-900"
              >
                {`${section.title} (${section.data.length})`}
              </Text>
            )}
            renderItem={({ item }: { item: InvoiceItem }): ReactElement => (
              <View className="pb-3">
                <InvoiceItemRow
                  item={item}
                  categories={categoryIds.has(item.id) ? categories : null}
                  isSelected={selectedIds.has(item.id)}
                  isSearching={searchingId === item.id}
                  isDisabled={isAdding}
                  onToggle={(): void =>
                    setSelected(item.id, !selectedIds.has(item.id))
                  }
                  onEdit={(): void => setEditedId(item.id)}
                  onQuantityChange={(quantity: number): void =>
                    changeItem(item, changeQuantity(item, quantity))
                  }
                  onProductFormChange={(productForm): void =>
                    changeItem(item, { productForm })
                  }
                  onCategoryChange={(category: string): void =>
                    changeItem(item, { category })
                  }
                  onRetrySearch={(): void => void retrySearch(item)}
                />
              </View>
            )}
          />
          <View className="border-t border-neutral-200 bg-surface px-4 py-3">
            <Button
              label={
                isAdding
                  ? 'Ajout en cours…'
                  : selectedIds.size === 0
                    ? 'Cochez les produits à ajouter'
                    : `Ajouter ${countProducts(selectedIds.size)} au stock`
              }
              icon={Plus}
              isBusy={isAdding}
              isDisabled={selectedIds.size === 0}
              onPress={(): void => void addToStock()}
            />
          </View>
        </>
      )}

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Supprimer cette liste ?"
        description={`${countProducts(items.length)} ${items.length === 1 ? 'ne sera pas ajouté' : 'ne seront pas ajoutés'} à votre stock ni à votre budget. Cette action est définitive.`}
        confirmLabel="Supprimer la liste"
        busyLabel="Suppression…"
        isBusy={isRemoving}
        error={removalError}
        onConfirm={(): void => void removeList()}
        onCancel={(): void => setIsConfirmOpen(false)}
      />

      {editedItem !== undefined && (
        <InvoiceItemEditor
          item={editedItem}
          categories={categories}
          onClose={(): void => setEditedId(null)}
          onSave={(changes: InvoiceItemChanges): Promise<void> =>
            saveEdits(editedItem, changes)
          }
        />
      )}
    </View>
  );
}
