/** Colors and icons of post-it categories (DESIGN_SYSTEM 4 and 5). Color never speaks alone. */
import type { IconName } from '@mimir/ui';

export const COLORS = {
  yellow: { light: '#f6e3a1', sepia: '#e9cf7c', dark: '#5a4a14' },
  green: { light: '#cfe6c9', sepia: '#bfd4a8', dark: '#274a2c' },
  blue: { light: '#c9dff2', sepia: '#b9cedc', dark: '#1f4460' },
  pink: { light: '#f3cfdb', sepia: '#e6bdbe', dark: '#5c2c40' },
  orange: { light: '#fcd9c4', sepia: '#efc4a4', dark: '#6b3410' },
  purple: { light: '#e0d4f5', sepia: '#d3c2de', dark: '#3f2d6b' },
  teal: { light: '#c5e8e4', sepia: '#b4d6cc', dark: '#12494a' },
  gray: { light: '#dedbd3', sepia: '#d4c9b3', dark: '#3d3d3d' },
} as const;

export type ColorName = keyof typeof COLORS;
export const COLOR_NAMES = Object.keys(COLORS) as ColorName[];
export const ICONS = ['rotate', 'chat', 'search', 'bulb', 'flag', 'star', 'heart', 'book'] as const;

/** Stored values are read as untrusted: an unknown one falls back. */
export const colorOf = (name: string | undefined, paper: 'light' | 'sepia' | 'dark' = 'dark'): string =>
  (COLORS[name as ColorName] ?? COLORS.gray)[paper];

export const iconOf = (name: string | undefined): IconName => ICONS.find((icon) => icon === name) ?? 'flag';
