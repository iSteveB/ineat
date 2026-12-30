import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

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
    <View className="gap-3">
      <Text
        accessibilityRole="header"
        className="px-2 font-sans-bold text-xl text-neutral-900"
      >
        Courses à ranger
      </Text>
      {invoices.map((invoice: PendingInvoice): ReactElement => (
        <Pressable
          key={invoice.id}
          accessibilityRole="button"
          onPress={(): void =>
            router.push({
              pathname: '/invoice/[id]',
              params: { id: invoice.id },
            })
          }
          className="gap-1 rounded-lg border border-neutral-200 bg-surface p-4 active:bg-neutral-50"
        >
          <Text className="font-sans-medium text-base text-neutral-900">
            {invoice.merchantName ?? 'Facture'}
          </Text>
          <Text className="font-sans text-sm text-neutral-600">
            {`${formatDate(invoice.purchaseDate ?? invoice.createdAt)} · ${countProducts(invoice.pendingItemCount)}`}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
