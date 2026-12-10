import { Pressable, View } from 'react-native';
import { Check, House, LifeBuoy, PiggyBank, ScanEye, ShieldCheck, ShoppingBag, Sprout, type LucideIcon } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import type { GoalId } from '@/lib/database.types';
import { glass, palette } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

const ICONS: Record<GoalId, LucideIcon> = {
  control: ScanEye,
  save_monthly: PiggyBank,
  emergency_fund: ShieldCheck,
  buy_something: ShoppingBag,
  get_out_of_debt: LifeBuoy,
  organize_home: House,
  start_investing: Sprout,
};

type GoalOptionProps = { id: GoalId; label: string; selected: boolean; onToggle: () => void };

/** Um objetivo marcável (vários podem ser escolhidos). */
export function GoalOption({ id, label, selected, onToggle }: GoalOptionProps) {
  const { colors } = useTheme();
  const Icon = ICONS[id];

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      className="min-h-[60px] flex-row items-center gap-3 rounded-2xl border px-4 py-3 active:opacity-80"
      style={
        selected
          ? { backgroundColor: 'rgba(245, 195, 59, 0.12)', borderColor: 'rgba(245, 195, 59, 0.55)', boxShadow: glass.innerShadowAmber }
          : { backgroundColor: glass.fill, borderColor: glass.border, boxShadow: glass.innerShadow }
      }>
      <Icon size={22} color={selected ? colors.primaryStrong : colors.inkMuted} strokeWidth={1.75} />
      <AppText variant="bodyStrong" className="flex-1">
        {label}
      </AppText>
      <View
        className="h-6 w-6 items-center justify-center rounded-full border"
        style={selected ? { backgroundColor: colors.primary, borderColor: colors.primary } : { borderColor: palette.border }}>
        {selected && <Check size={14} color={colors.onPrimary} strokeWidth={3} />}
      </View>
    </Pressable>
  );
}
