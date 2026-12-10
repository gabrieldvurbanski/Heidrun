import { Image, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';

import { palette } from '@/theme/palette';
/** Aparece no painel só no dia do aniversário da pessoa. */
export function BirthdayCard({ name, age }: { name: string; age: number }) {
  return (
    <Glass tint="amber" className="flex-row items-center gap-4 p-4">
      <Image
        source={require('@/assets/brand/heidrun-comemorando-360.png')}
        accessible={false}
        style={{ width: 72, height: 72, borderRadius: 20 }}
      />
      <View className="flex-1 gap-1">
        <AppText variant="heading">Feliz aniversário, {name}!</AppText>
        <AppText style={{ color: palette.onAmberMuted }}>
          {age} anos hoje. Que o novo ano venha com o reservatório sempre cheio.
        </AppText>
      </View>
    </Glass>
  );
}
