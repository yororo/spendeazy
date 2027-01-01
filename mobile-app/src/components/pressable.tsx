import { useState, type ComponentProps } from 'react';
import { Pressable as NativePressable } from 'react-native';

import { focusRing, interaction, radius } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';

/** Keep the native target, ref, event handlers and hit area intact. */
export function Pressable({ style, onFocus, onBlur, ...props }: ComponentProps<typeof NativePressable>) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return <NativePressable
    {...props}
    onFocus={event => { setFocused(true); onFocus?.(event); }}
    onBlur={event => { setFocused(false); onBlur?.(event); }}
    style={state => [
      focused && { borderRadius: radius.badge },
      typeof style === 'function' ? style(state) : style,
      state.pressed && { opacity: interaction.pressedOpacity },
      focused && focusRing(palette),
    ]}
  />;
}
