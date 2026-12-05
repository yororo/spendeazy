import type { ColorScheme } from '@/navigation/appearance';

/**
 * Declared and derived tokens from mobile-app/design/DESIGN_TOKEN.md.
 * Translucent surface fills also render when native glass is unavailable.
 */
export const palette = {
  light: {
    textPrimary: '#25334D',
    textSecondary: '#64738B',
    brandPrimary: '#5361D8',
    onBrand: '#FFFFFF',
    surfaceModal: '#FAFAFE',
    stateWarning: '#986224',
    statePositive: '#397F7A',
    stateNegative: '#A64F3D',
    canvas: '#F6F7FC',
    navigation: '#FFFFFF80',
    navigationBorder: '#FFFFFFE6',
    selectedSpace: '#EEECFA',
    selectedSpaceBorder: '#D8D4F0',
    spaceOption: '#FFFFFF',
    spaceOptionBorder: '#E8E9F1',
    avatar: '#E1E4FF',
    profileAvatar: '#E4E1F6',
    memberAvatar: '#DCEFED',
    sharedCard: '#FCFBFFB3',
    sharedCardBorder: '#FFFFFFCC',
    divider: '#64738B1A',
    addBorder: '#FFFFFFCC',
    addShadow: '#535FC94D',
    fieldBorder: '#E5E7EF',
    editorField: '#FFFFFF90',
    importCard: '#FCFBFF',
    importCardMiddle: '#EEEBFA',
    importCardBack: '#DDD9F3',
    importCategory: '#F0EEFC',
    importCategoryBorder: '#CEC9EE',
    importRuleTrack: '#EFEDF7',
    segmentedTrack: '#E5E8F580',
    segmentedSelected: '#FFFFFFCC',
    glassTint: '#FFFFFF66',
    glassBorder: '#FFFFFFE6',
    summaryCardShadow: '#646A9D12',
    chartBar: '#7882C6',
    chartThreshold: '#906037',
    spendingMeter: '#929BCE',
    meterExcess: '#CE876D',
    meterTrack: '#D9DDEC',
    scrim: '#20283B66',
    add: '#6976E6',
    onAdd: '#FFFFFF',
    shadow: '#4E558F20',
  },
  dark: {
    textPrimary: '#EEF1FC',
    textSecondary: '#A6B1C8',
    brandPrimary: '#A4AEFF',
    onBrand: '#141A2B',
    surfaceModal: '#22283D',
    stateWarning: '#F1C17E',
    statePositive: '#85D3C4',
    stateNegative: '#F3A594',
    canvas: '#141A2B',
    navigation: '#272E41D9',
    navigationBorder: '#A7B1DC26',
    selectedSpace: '#34304D',
    selectedSpaceBorder: '#69618C',
    spaceOption: '#272E41',
    spaceOptionBorder: '#A7B1DC26',
    avatar: '#414966',
    profileAvatar: '#34304D',
    memberAvatar: '#264844',
    sharedCard: '#272E41B3',
    sharedCardBorder: '#A7B1DC26',
    divider: '#A6B1C826',
    addBorder: '#A7B1DC26',
    addShadow: '#00000040',
    fieldBorder: '#75809E',
    editorField: '#22283DD9',
    importCard: '#22283D',
    importCardMiddle: '#34304D',
    importCardBack: '#41405C',
    importCategory: '#34304D',
    importCategoryBorder: '#69618C',
    importRuleTrack: '#343B58',
    segmentedTrack: '#343B5880',
    segmentedSelected: '#414966CC',
    glassTint: '#272E4180',
    glassBorder: '#A7B1DC26',
    summaryCardShadow: '#00000040',
    chartBar: '#A4AEFF',
    chartThreshold: '#D9AB7D',
    spendingMeter: '#A4AEFF',
    meterExcess: '#F3A594',
    meterTrack: '#75809E',
    scrim: '#06091399',
    add: '#6976E6',
    onAdd: '#FFFFFF',
    shadow: '#00000040',
  },
} as const;

export type AppPalette = (typeof palette)[ColorScheme];

export const fontFamily = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
} as const;

export const typeScale = {
  pageTitle: 27,
  sectionTitle: 15,
  button: 15,
  body: 16,
  metadata: 12,
  summaryMetric: 23,
  budgetAmount: 34,
  budgetTotal: 42,
  pageTitleTracking: -0.9,
} as const;

export const space = {
  screenHorizontal: 20,
  screenBottom: 16,
  cardGap: 14,
  cardInset: 22,
  dialogInset: 24,
  dialogGap: 24,
  sheetPaddingTop: 12,
  sheetPaddingBottom: 30,
  sheetGap: 20,
  fieldLabelGap: 6,
  rowGap: 4,
} as const;

export const radius = {
  control: 16,
  summaryCard: 30,
  dialog: 26,
  sheet: 28,
  navigation: 32,
} as const;

export const controlSize = {
  primaryAction: 52,
  field: 58,
  navigation: 64,
  addAction: 64,
  minimumTarget: 48,
} as const;

export const browseList = {
  summary: {
    alignItems: 'center',
    gap: space.rowGap,
    paddingTop: space.rowGap,
    paddingBottom: space.fieldLabelGap,
  },
  summaryLabel: {
    minHeight: controlSize.minimumTarget,
    justifyContent: 'center',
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

// Light values are extracted from the design; dark values adapt the composition.
export const designRecipes = {
  light: {
    canvas: [
      { colors: ['#CBC5F1A0', '#DFDAF400'], center: [1, 0.22], size: [1.6, 0.8] },
      { colors: ['#BCE8E690', '#D4ECE900'], center: [0, 0.43], size: [1.6, 0.65] },
      { colors: ['#E2D5F276', '#EAE0F000'], center: [0.85, 0.87], size: [1.7, 0.6] },
    ],
    glass: ['#FFFFFFD9', '#FFFFFF66', '#FFFFFFA6'],
    highlight: '#FFFFFFCC',
    navigationHighlight: '#FFFFFF',
    selectedTab: ['#E1E4FFCC', '#F4F5FFB3'],
    add: ['#9AA6F4D9', '#6976E6EB', '#505ACAD9'],
    addHighlight: '#FFFFFFA6',
  },
  dark: {
    canvas: [
      { colors: ['#51437D40', '#141A2B00'], center: [1, 0.22], size: [1.6, 0.8] },
      { colors: ['#28636130', '#141A2B00'], center: [0, 0.43], size: [1.6, 0.65] },
    ],
    glass: ['#272E41D9', '#272E4180', '#272E41D9'],
    highlight: '#C5CDFF12',
    navigationHighlight: '#C5CDFF12',
    selectedTab: ['#414966CC', '#343B58B3'],
    add: ['#9AA6F4D9', '#6976E6EB', '#505ACAD9'],
    addHighlight: '#C5CDFF12',
  },
} as const;
