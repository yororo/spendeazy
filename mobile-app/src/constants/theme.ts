import type { ColorScheme } from '@/navigation/appearance';

/** Shared native tokens based on docs/home-design/manrope.html and home.css. */
export const palette = {
  light: {
    textPrimary: '#101822',
    textSecondary: '#505E6A',
    brandPrimary: '#006E64',
    onBrand: '#FFFFFF',
    surfaceModal: '#FFFFFF',
    stateWarning: '#915100',
    statePositive: '#147039',
    stateNegative: '#B52532',
    onNegative: '#FFFFFF',
    canvas: '#FFFFFF',
    navigation: '#FFFFFF',
    navigationBorder: '#DCE2E6',
    selectedSpace: '#DAF6F1',
    selectedSpaceBorder: '#B3DFD7',
    spaceOption: '#FFFFFF',
    spaceOptionBorder: '#DCE2E6',
    avatar: '#DAF6F1',
    profileAvatar: '#DAF6F1',
    memberAvatar: '#DAF6F1',
    sharedCard: '#FFFFFF',
    sharedCardBorder: '#DCE2E6',
    divider: '#DCE2E6',
    fieldBorder: '#85949A',
    editorField: '#FFFFFF',
    importCard: '#FFFFFF',
    importCardMiddle: '#DAF6F1',
    importCardBack: '#B3DFD7',
    importCategory: '#DAF6F1',
    importCategoryBorder: '#B3DFD7',
    importRuleTrack: '#E8EDF1',
    segmentedTrack: '#E8EDF1',
    segmentedSelected: '#FFFFFF',
    chartBar: '#006E64',
    chartThreshold: '#915100',
    spendingMeter: '#006E64',
    meterExcess: '#B52532',
    meterTrack: '#E8EDF1',
    scrim: '#20283B66',
    add: '#006E64',
    onAdd: '#FFFFFF',
    shadow: '#001B2210',
  },
  dark: {
    textPrimary: '#F8FAFA',
    textSecondary: '#C2CCCE',
    brandPrimary: '#41E9D8',
    onBrand: '#041714',
    surfaceModal: '#121516',
    stateWarning: '#FFCA6D',
    statePositive: '#7EEDAB',
    stateNegative: '#FF9294',
    onNegative: '#280508',
    canvas: '#020303',
    navigation: '#121516',
    navigationBorder: '#363E40',
    selectedSpace: '#103B39',
    selectedSpaceBorder: '#36615D',
    spaceOption: '#121516',
    spaceOptionBorder: '#363E40',
    avatar: '#103B39',
    profileAvatar: '#103B39',
    memberAvatar: '#103B39',
    sharedCard: '#121516',
    sharedCardBorder: '#363E40',
    divider: '#363E40',
    fieldBorder: '#788789',
    editorField: '#121516',
    importCard: '#121516',
    importCardMiddle: '#103B39',
    importCardBack: '#214C48',
    importCategory: '#103B39',
    importCategoryBorder: '#36615D',
    importRuleTrack: '#394043',
    segmentedTrack: '#394043',
    segmentedSelected: '#121516',
    chartBar: '#41E9D8',
    chartThreshold: '#FFCA6D',
    spendingMeter: '#41E9D8',
    meterExcess: '#FF9294',
    meterTrack: '#394043',
    scrim: '#06091399',
    add: '#41E9D8',
    onAdd: '#041714',
    shadow: '#001B2210',
  },
} as const;

export type AppPalette = (typeof palette)[ColorScheme];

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
  pageTitle: 27,
  sectionTitle: 18,
  button: 15,
  body: 16,
  metadata: 12,
  supporting: 14,
  summaryMetric: 23,
  budgetAmount: 34,
  budgetTotal: 42,
  pageTitleTracking: -0.9,
} as const;

export const space = {
  screenHorizontal: 16,
  screenBottom: 16,
  cardGap: 14,
  contentGap: 10,
  cardInset: 16,
  dialogInset: 24,
  dialogGap: 24,
  sheetPaddingTop: 12,
  sheetPaddingBottom: 30,
  sheetGap: 20,
  fieldLabelGap: 6,
  rowGap: 4,
} as const;

export const radius = {
  control: 14,
  summaryCard: 17,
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
} as const;

export const profileAvatarSize = 84;

export const comparisonChart = {
  trackHeight: 12,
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
    gap: 12,
    paddingVertical: 12,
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

export function paletteFor(scheme: ColorScheme): AppPalette {
  return palette[scheme];
}

// Decorative washes are limited to sign-in.
export const designRecipes = {
  light: { canvas: [
    { colors: ['#B3DFD7A0', '#DAF6F100'], center: [1, 0.22], size: [1.6, 0.8] },
    { colors: ['#DAF6F190', '#DAF6F100'], center: [0, 0.43], size: [1.6, 0.65] },
  ] },
  dark: { canvas: [
    { colors: ['#103B39A0', '#02030300'], center: [1, 0.22], size: [1.6, 0.8] },
    { colors: ['#103B3960', '#02030300'], center: [0, 0.43], size: [1.6, 0.65] },
  ] },
} as const;
