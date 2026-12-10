import { View } from 'react-native';
import { CreditCard, ReceiptText } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { formatShortDate } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { palette, tint } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { dueLabel, type Bill } from './bills';

/** Uma conta a pagar: o que é, quando vence (com destaque se está perto) e quanto. */
function BillRow({ bill, isLast }: { bill: Bill; isLast: boolean }) {
  const { colors } = useTheme();
  const Icon = bill.kind === 'fatura' ? CreditCard : ReceiptText;
  // Perto de vencer: a cor vem SEMPRE junto com o texto ("vence hoje"), nunca sozinha.
  const urgent = bill.daysLeft <= 3;
  return (
    <View
      className="flex-row items-center gap-3 px-4 py-3.5"
      style={isLast ? undefined : { borderBottomWidth: 1, borderBottomColor: tint.hairline }}
      accessible
      accessibilityLabel={`${bill.name}, ${formatBRL(bill.amountCents)}, ${dueLabel(bill.daysLeft)}${bill.open ? ', fatura ainda aberta' : ''}`}>
      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(245,195,59,0.12)' }}>
        <Icon size={20} color={colors.primaryStrong} />
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="bodyStrong" numberOfLines={1}>
          {bill.name}
        </AppText>
        <AppText variant="caption" style={{ color: urgent ? palette.primaryStrong : palette.inkMuted }} className={urgent ? 'font-sans-semibold' : ''}>
          {formatShortDate(bill.due)} · {dueLabel(bill.daysLeft)}
          {bill.open ? ' · ainda aberta' : ''}
        </AppText>
      </View>
      <AppText variant="bodyStrong">{formatBRL(bill.amountCents)}</AppText>
    </View>
  );
}

export function BillList({ bills }: { bills: Bill[] }) {
  return (
    <View>
      {bills.map((bill, index) => (
        <BillRow key={bill.key} bill={bill} isLast={index === bills.length - 1} />
      ))}
    </View>
  );
}
