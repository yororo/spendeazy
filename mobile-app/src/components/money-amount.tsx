import { numericText, typeScale } from '@/constants/theme';
import { Text } from 'react-native';

import { displayMoneyAmount } from '@/navigation/money-amount';
import { useAppTheme } from '@/navigation/app-theme';

export function MoneyAmount({ amount, variant = 'body' }: { amount: string; variant?: 'body' | 'row' | 'total' }) {
  const { palette, fonts } = useAppTheme();
  const shown = displayMoneyAmount(amount);
  return (
    <Text
      selectable
      accessibilityLabel={`${shown} Philippine pesos`}
      style={{
        color: palette.textPrimary,
        flexShrink: 1,
        fontFamily: variant === 'total' ? fonts.semibold : fonts.medium,
        fontSize: variant === 'total' ? typeScale.budgetTotal : variant === 'row' ? typeScale.button : typeScale.body,
        letterSpacing: variant === 'total' ? typeScale.displayTracking : 0,
        ...numericText,
      }}>
      {shown}
    </Text>
  );
}
