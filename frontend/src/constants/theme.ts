export const theme = {
  colors: {
    primary: '#59C607',
    onPrimary: '#FFFFFF',
    primaryContainer: '#D3FDB9',
    onPrimaryContainer: '#1A4302',
    background: '#FDFDFD',
    onBackground: '#343737',
    surface: '#F4F5F0',
    onSurface: '#343737',
    surfaceVariant: '#E1E5D9',
    onSurfaceVariant: '#42483E',
    outline: '#73796E',
    error: '#F44336',
    errorContainer: '#FFDAD6',
    status: {
      active: '#59C607',
      expiring_soon: '#FF9800',
      expired: '#F44336',
      finished: '#1E1E1E',
      discarded: '#9E9E9E',
    },
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  radii: { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 },
  typography: {
    displayLarge: { fontSize: 57, lineHeight: 64, fontWeight: '700' as const },
    headlineMedium: { fontSize: 28, lineHeight: 36, fontWeight: '600' as const },
    titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const },
    titleMedium: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
    bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
    bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
    labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const },
    labelSmall: { fontSize: 11, lineHeight: 16, fontWeight: '500' as const },
  },
};

export const CATEGORIES = [
  'Grains & Pulses', 'Dairy', 'Fruits', 'Vegetables',
  'Spices & Condiments', 'Oils & Ghee', 'Snacks & Packaged Food',
  'Beverages', 'Meat & Seafood', 'Eggs', 'Frozen Items', 'Cooked Food', 'Other',
];

export const UNITS = ['g', 'kg', 'L', 'ml', 'pieces', 'dozen', 'lb', 'oz'];

export const STORAGE_LOCATIONS = ['fridge', 'pantry', 'freezer'];

export const STATUS_COLORS: Record<string, string> = {
  active: theme.colors.status.active,
  expiring_soon: theme.colors.status.expiring_soon,
  expired: theme.colors.status.expired,
  finished: theme.colors.status.finished,
  discarded: theme.colors.status.discarded,
};

export const STATUS_LABELS: Record<string, string> = {
  active: 'Fresh',
  expiring_soon: 'Expiring Soon',
  expired: 'Expired',
  finished: 'Finished',
  discarded: 'Discarded',
};

export const CATEGORY_ICONS: Record<string, string> = {
  'Grains & Pulses': 'wheat',
  'Dairy': 'milk',
  'Fruits': 'apple',
  'Vegetables': 'carrot',
  'Spices & Condiments': 'flame',
  'Oils & Ghee': 'droplets',
  'Snacks & Packaged Food': 'package',
  'Beverages': 'coffee',
  'Meat & Seafood': 'drumstick',
  'Eggs': 'egg',
  'Frozen Items': 'snowflake',
  'Cooked Food': 'cooking-pot',
  'Other': 'box',
};
