import { alertStyle, controlSize, radius, space, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { ChevronDown, ChevronUp, CircleAlert, CircleCheck, Info, RefreshCw, TriangleAlert } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Text, View } from 'react-native';
import { useAppTheme } from '@/navigation/app-theme';

const variants = {
  info: [Info, 'brandPrimary'],
  success: [CircleCheck, 'statePositive'],
  warning: [TriangleAlert, 'stateWarning'],
  error: [CircleAlert, 'stateNegative'],
} as const;

type AlertProps = {
  tone: keyof typeof variants;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void; icon?: ReactNode };
  details?: { label: string; content: ReactNode };
};

export function InlineAlert({ tone, title, message, action, details }: AlertProps) {
  const { palette, fonts } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const [Icon, token] = variants[tone];
  const accent = palette[token];
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.contentGap } as const;
  const label = { flexShrink: 1, fontFamily: fonts.semibold, fontSize: typeScale.button, color: palette.brandPrimary };
  return (
    <View style={{
      borderRadius: radius.control, borderWidth: alertStyle.borderWidth,
      borderColor: accent + alertStyle.borderAlpha, backgroundColor: accent + alertStyle.fillAlpha,
      padding: space.cardInset, paddingBottom: action || (details && !expanded) ? space.rowGap : space.cardInset,
    }}>
      <View accessibilityLiveRegion="polite" style={{ gap: space.fieldLabelGap }}>
        <View style={row}>
          <Icon accessible={false} size={alertStyle.iconSize} color={accent} />
          <Text accessibilityRole={tone === 'error' ? 'alert' : 'header'} style={{ flex: 1, fontFamily: fonts.semibold, fontSize: typeScale.body, color: palette.textPrimary }}>{title}</Text>
        </View>
        {message ? <Text style={{ fontFamily: fonts.medium, fontSize: typeScale.supporting, color: palette.textSecondary }}>{message}</Text> : null}
      </View>
      {details ? <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}
          style={{ ...row, minHeight: controlSize.minimumTarget }}>
          <Text style={label}>{details.label}</Text>
          <Chevron accessible={false} color={palette.brandPrimary} size={typeScale.sectionTitle} />
        </Pressable>
        {expanded ? <View style={{ borderTopWidth: alertStyle.borderWidth, borderTopColor: palette.divider, paddingTop: space.contentGap, gap: space.contentGap }}>
          {details.content}
        </View> : null}
      </> : null}
      {action ? <Pressable accessibilityRole="button" onPress={action.onPress} style={{ ...row, minHeight: controlSize.minimumTarget }}>
        {action.icon}
        <Text style={label}>{action.label}</Text>
      </Pressable> : null}
    </View>
  );
}

export function LoadError({ title, message, onRetry }: { title: string; message?: string; onRetry?: () => void }) {
  const { palette } = useAppTheme();
  return <InlineAlert tone="error" title={title} message={message} action={onRetry && {
    label: 'Retry', onPress: onRetry, icon: <RefreshCw accessible={false} color={palette.brandPrimary} size={typeScale.sectionTitle} />,
  }} />;
}
