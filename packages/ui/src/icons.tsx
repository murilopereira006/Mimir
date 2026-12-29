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
  pencil: 'M4 20l1-4L16 5l3 3L8 19z M13.5 7.5l3 3',
  rotate: 'M4 5v5h5 M4.6 10a8 8 0 1 1-.4 4',
  chat: 'M3 4h13v10H8l-5 4z M16 9h5v10l-4-3h-7v-2',
  bulb: 'M9 17h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3z',
  flag: 'M5 21V4h12l-2 4 2 4H5',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z',
  heart: 'M12 20C6 16 3 12.6 3 9a4.5 4.5 0 0 1 9-1a4.5 4.5 0 0 1 9 1c0 3.6-3 7-9 11z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  notebook: 'M6 3h13v18H6z M6 7H3 M6 12H3 M6 17H3 M10 8h5 M10 12h5',
  postit: 'M4 4h16v10l-6 6H4z M20 14h-6v6',
  user: 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M4 21c0-4 3.6-6 8-6s8 2 8 6',
  library: 'M5 4v16 M9 4v16 M13 7v13 M16.5 6l4 14',
  download: 'M12 4v11 M7 10l5 5 5-5 M4 20h16',
  filter: 'M4 6h16 M7 12h10 M10 18h4',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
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
