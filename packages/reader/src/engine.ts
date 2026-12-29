/** What the app needs from an EPUB renderer. foliate-js types never leave this package. */
import type { ContentMap, Range } from '@mimir/core';

export interface Appearance {
  flow: 'paginated' | 'scrolled';
  /** Text and page colors. */
  background: string;
  foreground: string;
  link: string;
  /** CSS font family, or null to keep the font of the book. */
  fontFamily: string | null;
  /** @font-face rules for that family, with absolute same-origin URLs. */
  fontFaces: string;
  fontSize: number;
  lineHeight: number;
  /** Side margins, as a percentage of the page width. */
  margin: number;
  /** How highlights mix with the page: 'screen' on dark themes, 'multiply' on light ones. */
  blend: 'screen' | 'multiply';
}

/** A mark to draw on the text. Offsets are relative to the normalized text of its chapter. */
export interface Mark {
  id: string;
  section: number;
  start: number;
  end: number;
  /** The words marked, to find them should the rendered chapter differ slightly from the index. */
  exact: string;
  kind: 'underline' | 'highlight' | 'focus';
  color: string;
  /** Highlights with a group get a tab in the margin. */
  tab: boolean;
}

export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface TextSelection {
  section: number;
  href: string;
  /** Text of the whole chapter, as rendered. */
  chapter: string;
  start: number;
  end: number;
  cfi: string | null;
  /** The selection on screen, relative to the reading area. */
  box: Box;
}

/** A place in the margin where one or more post-its start. */
export interface Tab {
  y: number;
  ids: string[];
}

export interface TocItem {
  label: string;
  href: string;
  items: TocItem[];
}

export interface Location {
  cfi: string;
  /** Visible text, as offsets in the whole book. */
  range: Range;
  section: number;
  /** Offset in the whole book where this chapter starts. */
  sectionStart: number;
  href: string;
  /** Text of the whole chapter, as rendered. */
  chapter: string;
  /** True when this screen follows a change of layout and not a movement. */
  reflowed: boolean;
}

export interface ReaderEvents {
  onLocation(location: Location): void;
  /** A tap on the page that is not a link or a text selection; x is 0..1 across the reading area. */
  onTap(x: number): void;
  onKey(key: string, ctrl: boolean): void;
  onSelection(selection: TextSelection | null): void;
  onMarkTap(ids: string[]): void;
  onTabs(tabs: Tab[]): void;
  onExternalLink(url: string): void;
  /** A link inside the book was followed: a jump, not an advance. */
  onInternalLink(): void;
  /** A chapter could not be shown. */
  onChapterError(section: number): void;
}

export interface ReaderEngine {
  open(file: Blob, map: ContentMap, lastCfi: string | null): Promise<void>;
  readonly toc: TocItem[];
  next(): Promise<void>;
  previous(): Promise<void>;
  goToHref(href: string): Promise<void>;
  goToOffset(section: number, offset: number): Promise<void>;
  goToSection(section: number): Promise<void>;
  /** Returns to where the last jump started. */
  back(): void;
  readonly canGoBack: boolean;
  setAppearance(appearance: Appearance): void;
  setMarks(marks: readonly Mark[]): void;
  /** Selects a passage of the chapter on screen, to widen the selection. */
  select(start: number, end: number): void;
  clearSelection(): void;
  close(): void;
}
