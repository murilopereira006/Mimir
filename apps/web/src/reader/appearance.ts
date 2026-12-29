/** Reading preferences of this device (READER_SPECIFICATION 2) and their translation to the engine. */

import atkinsonItalic from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2?url';
import atkinson from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2?url';
import atkinsonBold from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2?url';
import interItalic from '@fontsource/inter/files/inter-latin-400-italic.woff2?url';
import inter from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import interBold from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import literataItalic from '@fontsource/literata/files/literata-latin-400-italic.woff2?url';
import literata from '@fontsource/literata/files/literata-latin-400-normal.woff2?url';
import literataBold from '@fontsource/literata/files/literata-latin-700-normal.woff2?url';
import type { Appearance } from '@mimir/reader';

export const THEMES = {
  light: { background: '#f4efe4', foreground: '#1e3b2c', link: '#006935', pencil: '#4a6357', paper: 'light' },
  sepia: { background: '#f1e4cc', foreground: '#33291c', link: '#5a4200', pencil: '#62543f', paper: 'sepia' },
  dark: { background: '#121212', foreground: '#d9d9d9', link: '#1ed760', pencil: '#aaa69b', paper: 'dark' },
  oled: { background: '#000000', foreground: '#c9c9c9', link: '#1ed760', pencil: '#aaa69b', paper: 'dark' },
} as const;

const FONTS = {
  literata: { name: 'Literata', files: [literata, literataItalic, literataBold] },
  inter: { name: 'Inter', files: [inter, interItalic, interBold] },
  atkinson: { name: 'Atkinson Hyperlegible', files: [atkinson, atkinsonItalic, atkinsonBold] },
} as const;

export const FONT_CHOICES = ['original', 'literata', 'inter', 'atkinson'] as const;
export const fontName = (font: keyof typeof FONTS) => FONTS[font].name;
export const MARGINS = { narrow: 4, medium: 7, wide: 12 } as const;

export interface Preferences {
  theme: 'system' | keyof typeof THEMES;
  font: (typeof FONT_CHOICES)[number];
  fontSize: number;
  lineHeight: number;
  margins: keyof typeof MARGINS;
  flow: Appearance['flow'];
}

export const DEFAULTS: Preferences = {
  theme: 'dark',
  font: 'literata',
  fontSize: 19,
  lineHeight: 1.6,
  margins: 'medium',
  flow: 'paginated',
};

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;
const within = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && value >= min && value <= max ? value : fallback;

/** Stored preferences are read as untrusted: a damaged value falls back to the default. */
export function parsePreferences(json: string | null): Preferences {
  let raw: Record<string, unknown> = {};
  try {
    raw = (JSON.parse(json ?? '{}') as Record<string, unknown> | null) ?? {};
  } catch {
    /* defaults */
  }
  return {
    theme: oneOf(raw.theme, ['system', 'light', 'sepia', 'dark', 'oled'], DEFAULTS.theme),
    font: oneOf(raw.font, FONT_CHOICES, DEFAULTS.font),
    fontSize: within(raw.fontSize, 14, 32, DEFAULTS.fontSize),
    lineHeight: within(raw.lineHeight, 1.2, 2.2, DEFAULTS.lineHeight),
    margins: oneOf(raw.margins, ['narrow', 'medium', 'wide'], DEFAULTS.margins),
    flow: oneOf(raw.flow, ['paginated', 'scrolled'], DEFAULTS.flow),
  };
}

export const themeOf = (p: Preferences, prefersDark: boolean) =>
  THEMES[p.theme === 'system' ? (prefersDark ? 'dark' : 'light') : p.theme];

export function toAppearance(p: Preferences, prefersDark: boolean): Appearance {
  const font = p.font === 'original' ? null : FONTS[p.font];
  const styles = [
    ['normal', 400],
    ['italic', 400],
    ['normal', 700],
  ] as const;
  const { background, foreground, link, paper } = themeOf(p, prefersDark);
  return {
    background,
    foreground,
    link,
    blend: paper === 'dark' ? 'screen' : 'multiply',
    flow: p.flow,
    fontFamily: font ? `"${font.name}", serif` : null,
    // Absolute URLs: the book is rendered from a blob: document.
    fontFaces: font
      ? font.files
          .map((file, i) => {
            const [style, weight] = styles[i] ?? styles[0];
            const url = new URL(file, document.baseURI).href;
            return `@font-face { font-family: "${font.name}"; font-style: ${style}; font-weight: ${weight}; src: url("${url}"); }`;
          })
          .join('\n')
      : '',
    fontSize: p.fontSize,
    lineHeight: p.lineHeight,
    margin: MARGINS[p.margins],
  };
}
