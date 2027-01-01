import type { ColorScheme } from '@/navigation/appearance';

/** Translucent fills sit over a fixed, softly graded canvas. */
export const palette = {
  light: {
    textPrimary: '#0A2239',
    textSecondary: '#364F65',
    brandPrimary: '#005959',
    onBrand: '#FFFFFF',
    focus: '#064BB5',
    surfaceModal: '#F8FCFFFA',
    stateWarning: '#783C00',
    statePositive: '#005534',
    stateNegative: '#9C193A',
    onNegative: '#FFFFFF',
    canvas: '#EDF5FC',
    canvasGlow: '#A3EADC',
    canvasShade: '#C5D9FC',
    reflection: '#FFFFFF80',
    navigation: '#F8FCFFF5',
    navigationBorder: '#FFFFFFF0',
    selectedSpace: '#A5EADB99',
    selectedSpaceBorder: '#FFFFFFD9',
    spaceOption: '#FFFFFFA6',
    spaceOptionBorder: '#FFFFFFE6',
    avatar: '#C6F4EB',
    profileAvatar: '#C6F4EB',
    memberAvatar: '#C6F4EB',
    sharedCard: '#FFFFFF94',
    sharedCardBorder: '#FFFFFFED',
    divider: '#40658A42',
    fieldBorder: '#506981',
    editorField: '#FFFFFFB8',
    importCard: '#F8FCFF',
    importCardMiddle: '#C6F4EB',
    importCardBack: '#9ADACF',
    importCategory: '#C6F4EB',
    importCategoryBorder: '#4A827C',
    importRuleTrack: '#DAE8F4',
    segmentedTrack: '#D0E3F2CC',
    segmentedSelected: '#FFFFFFF2',
    chartBar: '#007571',
    chartThreshold: '#854400',
    spendingMeter: '#007571',
    meterExcess: '#B52248',
    meterTrack: '#D3E2EF',
    scrim: '#07193180',
    add: '#005959',
    onAdd: '#FFFFFF',
    shadow: '#11407124',
  },
  dark: {
    textPrimary: '#F4FBFF',
    textSecondary: '#C1D6E8',
    brandPrimary: '#64F6DA',
    onBrand: '#032C31',
    focus: '#A4CEFF',
    surfaceModal: '#10253AFB',
    stateWarning: '#FFD08A',
    statePositive: '#89FBC2',
    stateNegative: '#FFBBCD',
    onNegative: '#370717',
    canvas: '#061222',
    canvasGlow: '#084649',
    canvasShade: '#1F335D',
    reflection: '#C4EDFF16',
    navigation: '#10253AF7',
    navigationBorder: '#CEF6FF52',
    selectedSpace: '#074447AD',
    selectedSpaceBorder: '#7AF7DE70',
    spaceOption: '#162F47BF',
    spaceOptionBorder: '#CEE9FF42',
    avatar: '#104946',
    profileAvatar: '#104946',
    memberAvatar: '#104946',
    sharedCard: '#122940AD',
    sharedCardBorder: '#C5E8FF42',
    divider: '#A7CFF34D',
    fieldBorder: '#9EB7CF',
    editorField: '#081C32AD',
    importCard: '#132B42',
    importCardMiddle: '#104946',
    importCardBack: '#14615D',
    importCategory: '#104946',
    importCategoryBorder: '#7EBFB8',
    importRuleTrack: '#304860',
    segmentedTrack: '#07182FA8',
    segmentedSelected: '#30516A',
    chartBar: '#49E0C7',
    chartThreshold: '#FFD08A',
    spendingMeter: '#49E0C7',
    meterExcess: '#FF93A9',
    meterTrack: '#354E67',
    scrim: '#010916AA',
    add: '#64F6DA',
    onAdd: '#032C31',
    shadow: '#010A1866',
  },
} as const;

export type AppPalette = Readonly<Record<keyof typeof palette.light, string>>;

export const fontFamily = {
  regular: 'Manrope_500Medium',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
} as const;

export const numericText = {
  fontVariant: ['tabular-nums'] as ['tabular-nums'],
} as const;

export const alertStyle = {
  fillAlpha: '0D',
  borderAlpha: '66',
  borderWidth: 1,
  iconSize: 20,
} as const;

export const typeScale = {
  pageTitle: 28,
  sectionTitle: 18,
  button: 15,
  body: 16,
  metadata: 12,
  supporting: 14,
  summaryMetric: 24,
  budgetAmount: 34,
  budgetTotal: 42,
  pageTitleTracking: -0.8,
  compactTitle: 22,
  amountInput: 48,
  amountTracking: -1.5,
  displayTracking: -2,
  labelTracking: 1,
} as const;

export const space = {
  screenHorizontal: 16,
  screenBottom: 16,
  controlInset: 16,
  cardGap: 16,
  contentGap: 10,
  cardInset: 16,
  dialogInset: 24,
  dialogGap: 24,
  sheetPaddingTop: 12,
  sheetPaddingBottom: 30,
  sheetGap: 20,
  fieldLabelGap: 6,
  rowGap: 4,
  tight: 2,
  inline: 8,
  group: 12,
  section: 20,
  compactInset: 7,
  navigationInset: 6,
  maxContentWidth: 680,
} as const;

export const radius = {
  control: 16,
  summaryCard: 22,
  innerControl: 12,
  chip: 18,
  tab: 28,
  badge: 8,
  track: 3,
  marker: 2,
  dialog: 26,
  sheet: 28,
  navigation: 42,
} as const;

export const controlSize = {
  primaryAction: 52,
  field: 58,
  navigation: 64,
  addAction: 56,
  minimumTarget: 48,
  compact: 36,
  segment: 44,
  amountMinWidth: 96,
  handleHeight: 4,
  stepHeight: 3,
  progressHeight: 6,
} as const;

export const avatarSize = { compact: 28, standard: 32, member: 46 } as const;

export const contentColumn = {
  width: '100%',
  maxWidth: space.maxContentWidth,
  alignSelf: 'center',
} as const;

export const profileAvatarSize = 84;

export const comparisonChart = {
  trackHeight: 12,
  meterHeight: 10,
  compactHeight: 7,
  markerWidth: 2,
  labelWidth: 34,
  amountWidth: 108,
} as const;

export const browseList = {
  summary: {
    alignItems: 'center',
    gap: space.rowGap,
    padding: space.cardInset,
  },
  row: {
    minHeight: 67,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.group,
    paddingVertical: space.group,
  },
  rowTextGap: 3,
  categoryIconSize: 20,
} as const;

// Optical sizing for the supported-provider row: compact symbols need more height
// than wide wordmarks. Both appearances retain the same row footprint.
export const providerLogoSize = {
  rowWidth: 280,
  rowHeight: 36,
  light: { bdo: 64, eastwest: 88, gcash: 80 },
  dark: { bdo: 64, eastwest: 88, gcash: 36 },
} as const;

export function paletteFor(scheme: ColorScheme, reduceTransparency = false): AppPalette {
  const colors = palette[scheme];
  if (!reduceTransparency) return colors;

  // Keep the same hues but block underlying content on translucent surfaces.
  const solid = (fill: string) => fill.slice(0, 7);
  return {
    ...colors,
    navigation: solid(colors.navigation),
    surfaceModal: solid(colors.surfaceModal),
    sharedCard: solid(colors.sharedCard),
    selectedSpace: solid(colors.selectedSpace),
    spaceOption: solid(colors.spaceOption),
    editorField: solid(colors.editorField),
    segmentedTrack: solid(colors.segmentedTrack),
    segmentedSelected: solid(colors.segmentedSelected),
  };
}

export const iconSize = {
  small: 14,
  inline: 16,
  button: 18,
  standard: 20,
  action: 22,
  large: 26,
  illustration: 44,
} as const;

// Tint the icon, preserving the original Category swatch for data and selection.
export const categoryMark = {
  fillAlpha: '20',
  strokeWidth: 1.8,
  light: { target: 0, mix: 0.4 },
  dark: { target: 255, mix: 0.45 },
} as const;

export function categoryForeground(color: string, scheme: ColorScheme) {
  const { target, mix } = categoryMark[scheme];
  return '#' + [1, 3, 5].map(start => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16);
    return Math.round(channel + (target - channel) * mix).toString(16).padStart(2, '0');
  }).join('');
}

export const stroke = { thin: 1, emphasis: 2, selected: 3 } as const;
export const interaction = {
  disabledOpacity: 0.55,
  pressedOpacity: 0.9,
  focusWidth: 3,
  focusOffset: 1,
} as const;

export function focusRing(colors: AppPalette) {
  return { outlineWidth: interaction.focusWidth, outlineOffset: interaction.focusOffset, outlineColor: colors.focus };
}

export const elevation = {
  card: { offsetY: 6, blurRadius: 18, spreadDistance: -5 },
  floating: { offsetY: 8, blurRadius: 22, spreadDistance: -4 },
  navigation: 8,
} as const;

export function glassSurface(colors: AppPalette, depth: 'card' | 'floating' = 'card') {
  return {
    backgroundImage: `linear-gradient(135deg, ${colors.reflection}, ${colors.reflection.slice(0, 7)}00 72%)`,
    boxShadow: [{ offsetX: 0, ...elevation[depth], color: colors.shadow }],
  };
}

export function canvasImage(colors: AppPalette) {
  return `radial-gradient(ellipse at 95% 0%, ${colors.canvasGlow}, ${colors.canvasGlow}00 68%),
    radial-gradient(ellipse at 0% 76%, ${colors.canvasShade}, ${colors.canvasShade}00 70%)`;
}

// The sign-in illustration animates these washes independently.
export const designRecipes = {
  light: { canvas: [
    { colors: ['#A3EADCA0', '#A3EADC00'], center: [1, 0.22], size: [1.6, 0.8] },
    { colors: ['#C5D9FC90', '#A3EADC00'], center: [0, 0.43], size: [1.6, 0.65] },
  ] },
  dark: { canvas: [
    { colors: ['#084649A0', '#06122200'], center: [1, 0.22], size: [1.6, 0.8] },
    { colors: ['#1F335D90', '#06122200'], center: [0, 0.43], size: [1.6, 0.65] },
  ] },
} as const;
