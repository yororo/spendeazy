import { controlSize, elevation, iconSize, radius, space, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { usePathname, useRouter } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ArrowLeftRight, House, ChartColumn, PieChart, Plus, RotateCcw } from 'lucide-react-native';
import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DesignSurface, SelectedTabBackground } from '@/components/design-surface';
import { useAppTheme } from '@/navigation/app-theme';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { session } from '@/application/session-runtime';

const spring = { damping: 14, stiffness: 260, mass: 0.7 };

const tabs = [
  { name: 'index', label: 'Home', Icon: House },
  { name: 'expenses', label: 'Expenses', Icon: ArrowLeftRight },
  { name: 'budget', label: 'Budget', Icon: PieChart },
  { name: 'reports', label: 'Reports', Icon: ChartColumn },
] as const;

type TabBarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

export function SpendeazyTabBar({ state, navigateToTab }: TabBarProps) {
  const router = useRouter();
  const current = state.routes[state.index]?.name;
  const recovering = useSyncExternalStore(session.confirmation.subscribe, session.confirmation.hasReceipt, () => false);
  const addOpen = usePathname() === '/add';

  return <TabBarView
    current={current}
    recovering={recovering}
    addOpen={addOpen}
    onSelectTab={(name) => {
      const route = state.routes.find((candidate) => candidate.name === name);
      if (route) navigateToTab(route.key);
    }}
    onAdd={() => router.push(recovering ? '/import-statement' : '/add')}
  />;
}

export function TabBarView({ current, recovering, addOpen = false, onSelectTab, onAdd }: {
  current: string | undefined;
  recovering: boolean;
  addOpen?: boolean;
  onSelectTab: (name: (typeof tabs)[number]['name']) => void;
  onAdd: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { palette, fonts } = useAppTheme();
  const ActionIcon = recovering ? RotateCcw : Plus;
  const showLabels = width >= 360 && fontScale <= 1.2;
  const pressed = useSharedValue(0);
  const open = useSharedValue(0);
  useEffect(() => {
    open.value = withSpring(addOpen ? 1 : 0, spring);
  }, [addOpen, open]);
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.08 }] }));
  const selectedIndex = tabs.findIndex((tab) => tab.name === current);
  const [tabWidth, setTabWidth] = useState(0);
  const indicatorX = useSharedValue(-1);
  useEffect(() => {
    if (selectedIndex < 0 || tabWidth === 0) return;
    const target = selectedIndex * tabWidth;
    indicatorX.value = indicatorX.value < 0 ? target : withSpring(target, { damping: 18, stiffness: 220, mass: 0.8 });
  }, [selectedIndex, tabWidth, indicatorX]);
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, indicatorX.value) }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${open.value * 135}deg` }] }));

  return (
    <>
      <View pointerEvents="none" accessible={false} style={{ position: 'absolute', zIndex: 1, left: 0, right: 0, bottom: 0, height: Math.max(insets.bottom, space.inline), backgroundColor: palette.canvas }} />
      {/* Native tab screens stay below this floating navigation overlay. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', zIndex: 1, elevation: elevation.navigation, left: space.screenHorizontal, right: space.screenHorizontal, bottom: Math.max(insets.bottom, space.inline), flexDirection: 'row', alignItems: 'center', gap: space.group }}>
        <DesignSurface variant="navigation" containerStyle={{ flex: 1 }} style={{ minHeight: controlSize.navigation, padding: space.navigationInset, paddingHorizontal: width < 324 ? space.rowGap : space.navigationInset }}>
          <View accessibilityRole="tablist" onLayout={(event) => setTabWidth(event.nativeEvent.layout.width / tabs.length)} style={{ flexDirection: 'row' }}>
            {selectedIndex >= 0 && tabWidth > 0 ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: tabWidth }, indicatorStyle]}>
              <SelectedTabBackground />
            </Animated.View> : null}
            {tabs.map((tab) => {
              const selected = current === tab.name;
              return (
                <Pressable key={tab.name} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected }} onPress={() => onSelectTab(tab.name)} style={{ flex: 1, minHeight: controlSize.minimumTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.tab }}>
                  <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', gap: space.tight }}>
                    <tab.Icon color={selected ? palette.brandPrimary : palette.textSecondary} size={iconSize.standard} />
                    {showLabels ? <Text style={{ color: selected ? palette.brandPrimary : palette.textSecondary, fontFamily: selected ? fonts.semibold : fonts.medium, fontSize: typeScale.metadata, textAlign: 'center' }}>{tab.label}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </DesignSurface>
        <Animated.View style={buttonStyle}>
          <DesignSurface variant="add" style={{ width: controlSize.addAction, height: controlSize.addAction }}>
            <Pressable accessibilityRole="button" accessibilityLabel={recovering ? 'Check import status' : 'Add'} onPress={onAdd}
              onPressIn={() => { pressed.value = withSpring(1, spring); }} onPressOut={() => { pressed.value = withSpring(0, spring); }}
              style={{ flex: 1, borderRadius: radius.navigation, alignItems: 'center', justifyContent: 'center' }}>
              <Animated.View style={iconStyle} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><ActionIcon color={palette.onAdd} size={iconSize.large} /></Animated.View>
            </Pressable>
          </DesignSurface>
        </Animated.View>
      </View>
    </>
  );
}
