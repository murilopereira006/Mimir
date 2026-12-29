/** Sheets of the reader: contents, search and appearance. */
import { type ContentMap, type SearchHit, searchBook } from '@mimir/core';
import type { TocItem } from '@mimir/reader';
import { Button, Segmented, Sheet, Slider } from '@mimir/ui';
import { useMemo, useState } from 'react';
import { t } from '../i18n.ts';
import { DEFAULTS, FONT_CHOICES, fontName, type Preferences } from './appearance.ts';

function TocList({ items, onPick }: { items: TocItem[]; onPick: (href: string) => void }) {
  return (
    <ul className="toc">
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a book's contents never reorder.
        <li key={i}>
          <button type="button" disabled={!item.href} onClick={() => onPick(item.href)}>
            {item.label}
          </button>
          {item.items.length > 0 && <TocList items={item.items} onPick={onPick} />}
        </li>
      ))}
    </ul>
  );
}

export function TocSheet(props: { items: TocItem[]; onPick: (href: string) => void; onClose: () => void }) {
  return (
    <Sheet title={t.toc} closeLabel={t.close} onClose={props.onClose}>
      {props.items.length ? <TocList items={props.items} onPick={props.onPick} /> : <p>{t.noToc}</p>}
    </Sheet>
  );
}

export function SearchSheet(props: {
  map: ContentMap;
  query: string;
  onQuery: (query: string) => void;
  onPick: (hit: SearchHit) => void;
  onClose: () => void;
}) {
  const hits = useMemo(() => searchBook(props.map, props.query), [props.map, props.query]);
  return (
    <Sheet title={t.search} closeLabel={t.close} onClose={props.onClose}>
      <label className="search-field">
        <span className="visually-hidden">{t.search}</span>
        <input type="search" value={props.query} onChange={(e) => props.onQuery(e.target.value)} />
      </label>
      <p className="count" role="status">
        {props.query.trim().length < 2 ? t.searchHint : t.results(hits.length)}
      </p>
      <ul className="hits">
        {hits.map((hit) => (
          <li key={`${hit.section}:${hit.offset}`}>
            <button type="button" onClick={() => props.onPick(hit)}>
              {hit.before}
              <mark>{hit.match}</mark>
              {hit.after}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function AppearanceSheet(props: {
  preferences: Preferences;
  onChange: (next: Preferences) => void;
  onClose: () => void;
}) {
  const [p, setP] = useState(props.preferences);
  const change = (patch: Partial<Preferences>) => {
    const next = { ...p, ...patch };
    setP(next);
    props.onChange(next);
  };
  return (
    <Sheet title={t.appearance} closeLabel={t.close} onClose={props.onClose}>
      <Segmented
        label={t.theme}
        value={p.theme}
        options={(['system', 'light', 'sepia', 'dark', 'oled'] as const).map((v) => ({ value: v, label: t.themes[v] }))}
        onChange={(theme) => change({ theme })}
      />
      <Segmented
        label={t.font}
        value={p.font}
        options={FONT_CHOICES.map((v) => ({ value: v, label: v === 'original' ? t.originalFont : fontName(v) }))}
        onChange={(font) => change({ font })}
      />
      <Slider
        label={t.fontSize}
        value={p.fontSize}
        min={14}
        max={32}
        step={1}
        onChange={(fontSize) => change({ fontSize })}
      />
      <Slider
        label={t.lineHeight}
        value={p.lineHeight}
        min={1.2}
        max={2.2}
        step={0.1}
        onChange={(lineHeight) => change({ lineHeight: Math.round(lineHeight * 10) / 10 })}
      />
      <Segmented
        label={t.margins}
        value={p.margins}
        options={(['narrow', 'medium', 'wide'] as const).map((v) => ({ value: v, label: t.marginNames[v] }))}
        onChange={(margins) => change({ margins })}
      />
      <Segmented
        label={t.mode}
        value={p.flow}
        options={[
          { value: 'paginated', label: t.paginated },
          { value: 'scrolled', label: t.scrolled },
        ]}
        onChange={(flow) => change({ flow })}
      />
      <Button kind="outline" icon="undo" onClick={() => change(DEFAULTS)}>
        {t.reset}
      </Button>
    </Sheet>
  );
}
