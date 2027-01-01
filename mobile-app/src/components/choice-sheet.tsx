import { controlSize, glassSurface, iconSize, radius, space, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { useCallback, useEffect, useRef, type RefObject, type ElementRef, type ReactNode } from 'react';
import { X } from 'lucide-react-native';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/navigation/app-theme';
import { CompactAction } from '@/components/buttons';

type ShellProps = { titleLeading?: ReactNode; headerAccessory?: ReactNode; title: string; visible: boolean; onDismiss: () => void; children: ReactNode; dismissOnBackdrop?: boolean; showClose?: boolean; maxHeight?: ViewStyle['maxHeight']; restoreFocusRef?: RefObject<ElementRef<typeof View> | null>; initialFocusRef?: RefObject<ElementRef<typeof View> | null> };

export function ChoiceSheet(props: ShellProps & { presentation?: 'modal' | 'inline' }) {
  return <ModalShell {...props} />;
}

export function CenteredDialog(props: ShellProps) {
  return <ModalShell {...props} centered />;
}

function ModalShell({
  title, headerAccessory, titleLeading,
  visible,
  onDismiss,
  children,
  centered = false,
  dismissOnBackdrop = true,
  showClose = false,
  maxHeight = '100%',
  restoreFocusRef,
  initialFocusRef,
  presentation = 'modal',
}: {
  title: string; headerAccessory?: ReactNode; titleLeading?: ReactNode;
  visible: boolean;
  onDismiss: () => void;
  children: ReactNode;
  centered?: boolean;
  dismissOnBackdrop?: boolean;
  showClose?: boolean;
  maxHeight?: ViewStyle['maxHeight'];
  restoreFocusRef?: RefObject<ElementRef<typeof View> | null>;
  initialFocusRef?: RefObject<ElementRef<typeof View> | null>;
  presentation?: 'modal' | 'inline';
}) {
  const insets = useSafeAreaInsets();
  const { palette, fonts } = useAppTheme();
  const wasVisible = useRef(visible);
  const titleRef = useRef<ElementRef<typeof Text>>(null);
  const restoreFocus = useCallback(() => {
    if (restoreFocusRef?.current) AccessibilityInfo.sendAccessibilityEvent(restoreFocusRef.current, 'focus');
  }, [restoreFocusRef]);
  useEffect(() => {
    const dismissed = wasVisible.current && !visible;
    wasVisible.current = visible;
    // iOS supplies onDismiss after the native window closes; Android does not.
    if (!dismissed || (presentation === 'modal' && Platform.OS === 'ios')) return;
    const frame = requestAnimationFrame(restoreFocus);
    return () => cancelAnimationFrame(frame);
  }, [visible, restoreFocus, presentation]);
  const content = (
      <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: centered ? 'center' : 'flex-end', paddingTop: insets.top, paddingBottom: centered ? insets.bottom : 0, paddingHorizontal: centered ? space.screenHorizontal : 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={dismissOnBackdrop ? onDismiss : undefined}
          accessible={dismissOnBackdrop}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: palette.scrim,
          }}
        />
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={{ flexGrow: 0, maxHeight, borderRadius: centered ? radius.dialog : undefined }}>
        <View accessibilityViewIsModal
          style={{
            ...glassSurface(palette, 'floating'),
            backgroundColor: palette.surfaceModal,
            borderRadius: centered ? radius.dialog : 0,
            borderTopLeftRadius: centered ? radius.dialog : radius.sheet,
            borderTopRightRadius: centered ? radius.dialog : radius.sheet,
            borderCurve: 'continuous',
            paddingTop: centered ? space.dialogInset : space.sheetPaddingTop,
            paddingHorizontal: space.dialogInset,
            paddingBottom: centered ? space.dialogInset : Math.max(insets.bottom, space.sheetPaddingBottom),
            gap: centered ? space.dialogGap : space.sheetGap,
          }}>
          {showClose && !centered ? <View accessible={false} style={{ alignSelf: 'center', width: controlSize.compact, height: controlSize.handleHeight, borderRadius: radius.marker, backgroundColor: palette.fieldBorder }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.group }}>
          {titleLeading}
          <Text
            ref={titleRef}
            accessible
            accessibilityRole="header"
            style={{
              color: palette.textPrimary,
              fontFamily: fonts.semibold,
              fontSize: showClose ? typeScale.compactTitle : typeScale.sectionTitle,
              flex: 1,
            }}>
            {title}
          </Text>
          {headerAccessory}
          {showClose ? <CompactAction label={`Close ${title}`} variant="icon" icon={<X size={iconSize.standard} color={palette.textSecondary} />} onPress={onDismiss} /> : null}
          </View>
          {children}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
  );
  // A transparent modal route already owns the native presentation. Nesting a
  // React Native Modal there can leave iOS blocking touches after a child pops.
  if (presentation === 'inline') return visible ? <View style={{ flex: 1 }} accessibilityViewIsModal>{content}</View> : null;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onDismiss}
      onDismiss={restoreFocus}
      onShow={() => {
        if (initialFocusRef?.current) AccessibilityInfo.sendAccessibilityEvent(initialFocusRef.current, 'focus');
        else if (restoreFocusRef && titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
      }}
      accessibilityViewIsModal>
      {content}
    </Modal>
  );
}


