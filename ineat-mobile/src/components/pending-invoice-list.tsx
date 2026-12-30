import { useRouter } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import FileText from 'lucide-react-native/icons/file-text';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { WidgetCard } from '@/components/widget-card';
import { COLORS } from '@/lib/colors';
import { countProducts, formatDate } from '@/lib/format';
import type { PendingInvoice } from '@/lib/invoice-review';

/** Les factures importées dont des produits restent à ranger. */
export function PendingInvoiceList({
  invoices,
}: {
  invoices: PendingInvoice[];
}): ReactElement {
  const router = useRouter();

  return (
    <WidgetCard
      title="Courses à ranger"
      subtitle="Vérifiez les produits, puis ajoutez-les à votre stock."
    >
      {invoices.map((invoice: PendingInvoice, index: number): ReactElement => (
        <Pressable
          key={invoice.id}
          accessibilityRole="button"
          onPress={(): void =>
            router.push({
              pathname: '/invoice/[id]',
              params: { id: invoice.id },
            })
          }
          className={`flex-row items-center gap-3 py-3 active:opacity-60 ${
            index === 0 ? '' : 'border-t border-neutral-200'
          }`}
        >
          <View className="size-12 items-center justify-center rounded-md bg-accent-50">
            <FileText size={20} color={COLORS.accent800} />
          </View>
          <View className="flex-1">
            <Text className="font-sans-medium text-base text-neutral-900">
              {invoice.merchantName ?? 'Facture'}
            </Text>
            <Text className="font-sans text-sm text-neutral-600">
              {`${formatDate(invoice.purchaseDate ?? invoice.createdAt)} · ${countProducts(invoice.pendingItemCount)}`}
            </Text>
          </View>
          <ChevronRight size={20} color={COLORS.neutral500} />
        </Pressable>
      ))}
    </WidgetCard>
  );
}
