import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import CalendarX from 'lucide-react-native/icons/calendar-x';
import ChefHat from 'lucide-react-native/icons/chef-hat';
import Clock from 'lucide-react-native/icons/clock';
import HeartPulse from 'lucide-react-native/icons/heart-pulse';
import Package from 'lucide-react-native/icons/package';
import PackagePlus from 'lucide-react-native/icons/package-plus';
import ScanLine from 'lucide-react-native/icons/scan-line';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import Wallet from 'lucide-react-native/icons/wallet';
import { Fragment, useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { BudgetCard } from '@/components/budget-card';
import { Button } from '@/components/button';
import { CarrefourNotice } from '@/components/carrefour-notice';
import { useCarrefour } from '@/components/carrefour-provider';
import { ErrorNotice } from '@/components/error-notice';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { PendingInvoiceList } from '@/components/pending-invoice-list';
import { PriorityAction } from '@/components/priority-action';
import type { PriorityActionProps } from '@/components/priority-action';
import { ProductItem } from '@/components/product-item';
import { useProfile } from '@/components/profile-provider';
import { StatCard } from '@/components/stat-card';
import { StockScoresCard } from '@/components/stock-scores-card';
import { StockStatusCard } from '@/components/stock-status-card';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { getCurrentBudget } from '@/lib/budget';
import type { BudgetStats } from '@/lib/budget';
import { COLORS } from '@/lib/colors';
import { formatWeekday, plural } from '@/lib/format';
import { listPendingInvoices } from '@/lib/invoice-review';
import type { PendingInvoice } from '@/lib/invoice-review';
import type { PrimaryGoal } from '@/lib/profile';
import {
  formatNumber,
  getExpiry,
  getStockStats,
  listExpiringItems,
  listRecentItems,
  listStock,
} from '@/lib/stock';
import type { Expiry, StockItem, StockStats } from '@/lib/stock';
import { KeyboardSpace } from '@/components/keyboard-space';

interface HomeData {
  stats: StockStats;
  stock: StockItem[];
  recent: StockItem[];
  expiring: StockItem[];
  invoices: PendingInvoice[];
  /** `undefined` quand le budget n'a pas pu être lu. */
  budget: BudgetStats | null | undefined;
  loadedAt: Date;
}

type WidgetName = 'stock' | 'scores' | 'budget' | 'recent' | 'expiring';

const DEFAULT_WIDGETS: WidgetName[] = [
  'stock',
  'scores',
  'budget',
  'recent',
  'expiring',
];

/** L'ordre des cartes suit l'objectif choisi dans le profil. */
const WIDGETS_BY_GOAL: Record<PrimaryGoal, WidgetName[]> = {
  REDUCE_WASTE: ['expiring', 'stock', 'recent', 'scores', 'budget'],
  SAVE_MONEY: ['budget', 'stock', 'expiring', 'recent', 'scores'],
  EAT_BETTER: ['scores', 'stock', 'expiring', 'recent', 'budget'],
  FIND_MEAL_IDEAS: ['stock', 'expiring', 'recent', 'scores', 'budget'],
};

const getExpiringSubtitle = (items: StockItem[], now: Date): string => {
  const levels = new Set<string | undefined>(
    items.map(({ expiryDate, product }: StockItem): string | undefined => {
      const expiry: Expiry | null = getExpiry(
        expiryDate,
        product.category?.slug,
        now,
      );
      return expiry?.level;
    }),
  );
  if (levels.has('EXPIRED')) {
    return 'Certains produits ont dépassé leur date : vérifiez l’emballage.';
  }
  if (levels.has('CRITICAL')) return 'À consommer en priorité.';
  if (levels.has('WARNING')) return 'À prévoir dans vos prochains repas.';
  return 'Rien d’urgent pour le moment.';
};

export default function HomeScreen(): ReactElement {
  const router = useRouter();
  const bottomSpace: number = useNavigationBarSpace();
  const { data: session } = authClient.useSession();
  const { profile, refresh: refreshProfile } = useProfile();
  const [data, setData] = useState<HomeData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const canImport: boolean | undefined = profile?.capabilities.canImportDrive;

  const loadData = useCallback(async (): Promise<void> => {
    try {
      const [stats, stock, recent, expiring, invoices, budget] =
        await Promise.all([
          getStockStats(),
          listStock(),
          listRecentItems(),
          listExpiringItems(),
          listPendingInvoices(canImport),
          // Le budget a sa propre carte : son échec ne bloque pas l'accueil.
          getCurrentBudget().catch((): undefined => undefined),
        ]);
      setData({
        stats,
        stock,
        recent,
        expiring,
        invoices,
        budget,
        loadedAt: new Date(),
      });
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [canImport]);

  useFocusEffect(
    useCallback((): void => {
      void loadData();
    }, [loadData]),
  );

  // Une facture importée en arrière-plan rejoint les courses à ranger.
  const { importCount } = useCarrefour();
  useEffect((): void => {
    if (importCount > 0) void loadData();
  }, [importCount, loadData]);

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await Promise.all([loadData(), refreshProfile()]);
    setIsRefreshing(false);
  };

  const openStock = (): void => router.navigate('/stock');
  const openBudget = (): void => router.navigate('/budget');
  const addProducts = (): void => router.push('/ajouter');

  const getPriorityAction = ({
    stats,
    expiring,
  }: HomeData): PriorityActionProps => {
    switch (profile?.primaryGoal) {
      case 'REDUCE_WASTE':
        return {
          tone: 'warning',
          icon: TriangleAlert,
          title: 'Priorité anti-gaspillage',
          description:
            'Commencez par les produits qui expirent bientôt et transformez-les en repas.',
          actionLabel: 'Voir les produits',
          onPress: openStock,
        };
      case 'SAVE_MONEY':
        return {
          tone: 'accent',
          icon: Wallet,
          title: 'Gardez votre budget sous contrôle',
          description:
            'Consultez vos dépenses alimentaires et ajustez le reste du mois.',
          actionLabel: 'Voir mon budget',
          onPress: openBudget,
        };
      case 'EAT_BETTER':
        return {
          tone: 'accent',
          icon: HeartPulse,
          title: 'Mieux manger au quotidien',
          description:
            'Découvrez la qualité nutritionnelle des produits que vous avez chez vous.',
          actionLabel: 'Voir mon stock',
          onPress: openStock,
        };
      case 'FIND_MEAL_IDEAS':
        return {
          tone: 'accent',
          icon: ChefHat,
          title: 'Que cuisiner aujourd’hui ?',
          description: 'Trouvez des idées de repas avec ce que vous avez déjà.',
          actionLabel: 'Trouver une recette',
          onPress: (): void => router.navigate('/recettes'),
        };
      default:
        break;
    }
    if (expiring.length > 0) {
      return {
        tone: 'warning',
        icon: TriangleAlert,
        title: `${expiring.length} ${plural(expiring.length, 'produit', 'produits')} à traiter`,
        description:
          expiring.length > 1
            ? 'Ces produits expirent bientôt : cuisinez-les, congelez-les ou retirez-les.'
            : 'Ce produit expire bientôt : cuisinez-le, congelez-le ou retirez-le.',
        actionLabel: plural(
          expiring.length,
          'Voir le produit',
          'Voir les produits',
        ),
        onPress: openStock,
      };
    }
    if (stats.totalQuantity === 0) {
      return {
        tone: 'info',
        icon: Package,
        title: 'Votre frigo attend ses premières courses',
        description: 'Ajoutez un produit, on vous prévient avant qu’il expire.',
        actionLabel: 'Ajouter mon premier produit',
        onPress: addProducts,
      };
    }
    return {
      tone: 'accent',
      icon: PackagePlus,
      title: 'Rien n’expire bientôt',
      description:
        'Votre frigo vous dit merci. Pensez à ajouter vos derniers achats.',
      actionLabel: 'Ajouter mes achats',
      onPress: addProducts,
    };
  };

  const renderItems = (
    items: StockItem[],
    now: Date,
    showNutriscore: boolean,
  ): ReactElement[] =>
    items.map((item: StockItem, index: number): ReactElement => (
      <ProductItem
        key={item.id}
        item={item}
        now={now}
        isFirst={index === 0}
        showNutriscore={showNutriscore}
        onPress={(): void =>
          router.push({
            pathname: '/product/[id]',
            params: { id: item.product.id },
          })
        }
      />
    ));

  const renderWidget = (
    name: WidgetName,
    { stats, stock, recent, expiring, budget, loadedAt }: HomeData,
  ): ReactElement => {
    switch (name) {
      case 'stock':
        return <StockStatusCard stats={stats} onOpenStock={openStock} />;
      case 'scores':
        return <StockScoresCard stock={stock} />;
      case 'budget':
        return budget === undefined ? (
          <WidgetCard title="Budget">
            <ErrorNotice
              message="Impossible d’afficher votre budget."
              onRetry={(): void => void loadData()}
            />
          </WidgetCard>
        ) : (
          <BudgetCard
            stats={budget}
            now={loadedAt}
            onOpenBudget={openBudget}
            onCreated={loadData}
          />
        );
      case 'recent':
        return (
          <WidgetCard
            title="Ajouts récents"
            action={
              recent.length > 0
                ? { label: 'Stock', onPress: openStock }
                : undefined
            }
          >
            {recent.length > 0 ? (
              renderItems(recent, loadedAt, true)
            ) : (
              <Text className="rounded-md bg-neutral-50 p-4 font-sans-medium text-base text-neutral-900">
                Vos derniers ajouts apparaîtront ici
              </Text>
            )}
          </WidgetCard>
        );
      case 'expiring':
        return (
          <WidgetCard
            title="À consommer bientôt"
            subtitle={
              expiring.length > 0
                ? getExpiringSubtitle(expiring, loadedAt)
                : undefined
            }
            action={
              expiring.length > 0
                ? { label: 'Tout voir', onPress: openStock }
                : undefined
            }
          >
            {expiring.length > 0 ? (
              renderItems(expiring, loadedAt, false)
            ) : (
              <View className="flex-row items-center gap-3 rounded-md bg-success-50 p-4">
                <ShieldCheck size={24} color={COLORS.success700} />
                <View className="flex-1">
                  <Text className="font-sans-medium text-base text-success-700">
                    Rien n’expire cette semaine
                  </Text>
                  <Text className="font-sans text-sm text-neutral-700">
                    Votre frigo vous dit merci.
                  </Text>
                </View>
              </View>
            )}
          </WidgetCard>
        );
    }
  };

  const renderData = (current: HomeData): ReactElement => {
    const { stats, expiring, invoices } = current;
    const { expired } = stats.expiryBreakdown;
    const widgets: WidgetName[] = profile?.primaryGoal
      ? WIDGETS_BY_GOAL[profile.primaryGoal]
      : DEFAULT_WIDGETS;

    return (
      <>
        <PriorityAction {...getPriorityAction(current)} />
        <View className="flex-row gap-2">
          <StatCard
            icon={Package}
            value={formatNumber(stats.totalQuantity)}
            label="en stock"
            onPress={openStock}
          />
          <StatCard
            icon={Clock}
            tone="warning"
            value={String(expiring.length)}
            label="à consommer"
            onPress={openStock}
          />
          <StatCard
            icon={CalendarX}
            tone={expired > 0 ? 'danger' : 'accent'}
            value={formatNumber(expired)}
            label={plural(expired, 'expiré', 'expirés')}
            onPress={openStock}
          />
        </View>
        {invoices.length > 0 && <PendingInvoiceList invoices={invoices} />}
        {widgets.map((name: WidgetName): ReactElement => (
          <Fragment key={name}>{renderWidget(name, current)}</Fragment>
        ))}
      </>
    );
  };

  const firstName: string =
    profile?.firstName ?? session?.user.name.trim().split(' ')[0] ?? '';

  // Profil pas encore lu, par exemple hors connexion : l'accueil s'affiche.
  if (profile?.profileOnboardingCompletedAt === null) {
    return <Redirect href="/bienvenue" />;
  }

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="flex-1 bg-canvas"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refresh} />
        }
      >
        <View className="flex-row items-end justify-between gap-3">
          <View className="flex-1">
            <Text className="font-sans text-sm text-neutral-600">
              {formatWeekday(data?.loadedAt ?? new Date())}
            </Text>
            <Text
              accessibilityRole="header"
              className="type-h1 text-neutral-900"
            >
              {`Bonjour ${firstName || 'et bienvenue'}`}
            </Text>
          </View>
          <Button
            label="Scanner"
            icon={ScanLine}
            variant="secondary"
            onPress={(): void => router.push('/scanner')}
          />
        </View>

        <CarrefourNotice />
        {error !== null && (
          <ErrorNotice
            message={error}
            onRetry={(): void => {
              setError(null);
              void loadData();
            }}
          />
        )}
        {data === null && error === null && (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        )}
        {data !== null && renderData(data)}
      </ScrollView>
    </KeyboardSpace>
  );
}
