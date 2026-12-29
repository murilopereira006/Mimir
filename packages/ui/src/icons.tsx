/** Mimir icons: 24×24 stroke paths from the approved design (design/src/ui.py). */
const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12 M18 6 6 18',
  plus: 'M12 5v14 M5 12h14',
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14 M16.2 16.2 21 21',
  list: 'M8 6h12 M8 12h12 M8 18h12 M4 6h.5 M4 12h.5 M4 18h.5',
  type: 'M4 7V5h11v2 M9.5 5v14 M7 19h5 M15 12v-1h6v1 M18 11v8',
  more: 'M5 12h.5 M12 12h.5 M18.5 12h.5',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14',
  check: 'M4 12.5l5 5L20 6.5',
  alert: 'M12 3 2 20h20z M12 9v5 M12 17h.5',
  book: 'M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1c2-2 5-2 9-1V5c-4-1-7-1-9 1z M12 6v14',
  upload: 'M12 16V5 M7 10l5-5 5 5 M4 20h16',
  undo: 'M9 7 4 12l5 5 M4 12h11a5 5 0 0 1 0 10',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 2.8 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
