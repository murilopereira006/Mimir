import { type ContentMap, parseContentMap } from '@mimir/core';
import type { Book, Library, Progress } from '@mimir/database';
import { buildContentMap, createFoliateEngine, openBook, type ReaderEngine } from '@mimir/reader';
import { Button, EmptyState, IconButton, ProgressBar, Sheet } from '@mimir/ui';
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { closeReader } from '../navigation.ts';
import { readFile, writeFile } from '../platform/files.ts';
import { DEFAULTS, type Preferences, parsePreferences, themeOf, toAppearance } from '../reader/appearance.ts';
import { AppearanceSheet, SearchSheet, TocSheet } from '../reader/panels.tsx';
import { deviceId, ReadingSessionController } from '../reader/session.ts';

type Panel = 'toc' | 'search' | 'appearance' | null;

const prefersDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

/** A missing or outdated map is rebuilt from the book, which is kept unchanged. */
async function loadMap(file: Blob, sha: string): Promise<ContentMap> {
  const stored = await readFile('maps', sha);
  const map = stored ? parseContentMap(await stored.text()) : null;
  if (map) return map;
  const book = await openBook(file);
  try {
    const built = await buildContentMap(book, sha);
    await writeFile('maps', sha, JSON.stringify(built));
    return built;
  } finally {
    book.destroy?.();
  }
}

export function ReaderScreen({ library, fileId }: { library: Library; fileId: string }) {
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<ReaderEngine | null>(null);
  const session = useRef<ReadingSessionController | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [map, setMap] = useState<ContentMap | null>(null);
  const [state, setState] = useState<'opening' | 'ready' | 'failed'>('opening');
  const [progress, setProgress] = useState<Progress | null>(null);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [bars, setBars] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState('');
  const [externalUrl, setExternalUrl] = useState<string | null>(null);
  const [failedSection, setFailedSection] = useState<number | null>(null);
  const [askFinished, setAskFinished] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const located = useRef(0);

  const turn = async (direction: 'next' | 'previous') => {
    session.current?.touch();
    const before = located.current;
    await engine.current?.[direction]();
    if (direction === 'next' && before === located.current) session.current?.turnedPastEnd();
  };
  const jump = async (go: (e: ReaderEngine) => Promise<void> | void) => {
    const current = engine.current;
    if (!current) return;
    setPanel(null);
    setFailedSection(null);
    session.current?.jumping();
    await go(current);
    setCanGoBack(true);
  };
  const onKey = (key: string) => {
    if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') void turn('next');
    else if (key === 'ArrowLeft' || key === 'PageUp') void turn('previous');
    else if (key.toLowerCase() === 'f') setPanel('search');
    else if (key === 'Escape') setBars((v) => !v);
  };
  // The engine keeps its callbacks for its whole life; they reach the current handlers through this.
  const handlers = useRef({ turn, onKey });
  handlers.current = { turn, onKey };

  useEffect(() => {
    let disposed = false;
    let created: ReaderEngine | null = null;
    const start = async () => {
      const found = await library.get(fileId);
      const file = found && (await readFile('books', found.sha256));
      if (!found || !file) throw new Error('The book is not on this device');
      const [stored, savedPreferences, device] = [
        await library.progress(fileId),
        parsePreferences(await library.preference('appearance')),
        await deviceId(library),
      ];
      const contentMap = await loadMap(file, found.sha256);
      if (disposed || !container.current) return;
      setBook(found);
      setMap(contentMap);
      setProgress(stored);
      setPreferences(savedPreferences);
      const controller = new ReadingSessionController(library, contentMap, stored, device, (next, ask) => {
        setProgress(next);
        if (ask) setAskFinished(true);
      });
      session.current = controller;
      created = createFoliateEngine(
        container.current,
        {
          onLocation: (location) => {
            located.current++;
            controller.location(location);
          },
          onTap: (x) => {
            if (x < 0.3) void handlers.current.turn('previous');
            else if (x > 0.7) void handlers.current.turn('next');
            else setBars((v) => !v);
          },
          onKey: (key) => handlers.current.onKey(key),
          onExternalLink: setExternalUrl,
          onInternalLink: () => {
            controller.jumping();
            setCanGoBack(true);
          },
          onChapterError: setFailedSection,
        },
        toAppearance(savedPreferences, prefersDark()),
      );
      engine.current = created;
      await created.open(file, contentMap, stored.cfi);
      if (!disposed) setState('ready');
    };
    start().catch((error) => {
      console.error('The book could not be opened', error);
      if (!disposed) setState('failed');
    });

    const visibility = () => {
      if (document.visibilityState === 'hidden') session.current?.pause();
      else session.current?.resume();
    };
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.ctrlKey || event.metaKey || event.altKey || target.closest('input, textarea, dialog')) return;
      if (event.key === ' ' && target.closest('button')) return;
      handlers.current.onKey(event.key);
    };
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('keydown', keydown);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('keydown', keydown);
      session.current?.pause();
      session.current = null;
      created?.close();
      engine.current = null;
    };
  }, [library, fileId]);

  const applyPreferences = (next: Preferences) => {
    setPreferences(next);
    engine.current?.setAppearance(toAppearance(next, prefersDark()));
    library.setPreference('appearance', JSON.stringify(next)).catch((e) => console.error('Not saved', e));
  };

  const theme = themeOf(preferences, prefersDark());
  const percent = progress?.percentage ?? 0;

  return (
    <main className="reader" style={{ background: theme.background, color: theme.foreground }}>
      <div className="page" ref={container} />

      {state === 'opening' && (
        <p className="reader-status" role="status">
          {t.opening}
        </p>
      )}
      {state === 'failed' && (
        <div className="reader-status">
          <EmptyState icon="alert" title={t.openFailed} body="">
            <Button onClick={closeReader}>{t.back}</Button>
          </EmptyState>
        </div>
      )}
      {failedSection !== null && (
        <div className="reader-status reader-error" role="alert">
          <EmptyState icon="alert" title={t.chapterFailed} body="">
            <Button onClick={() => void jump((e) => e.goToSection(failedSection + 1))}>{t.skipChapter}</Button>
          </EmptyState>
        </div>
      )}

      {bars ? (
        <header className="bar bar-top">
          <IconButton icon="back" label={t.back} onClick={closeReader} />
          <div className="bar-title">
            <strong>{book?.title}</strong>
            <small>{book?.authors}</small>
          </div>
          {canGoBack && (
            <IconButton
              icon="undo"
              label={t.goBack}
              onClick={() => {
                void jump((e) => e.back()).then(() => setCanGoBack(engine.current?.canGoBack ?? false));
              }}
            />
          )}
        </header>
      ) : (
        <button type="button" className="visually-hidden" onClick={() => setBars(true)}>
          {t.appearance}
        </button>
      )}

      {bars && state === 'ready' ? (
        <footer className="bar bar-bottom">
          <ProgressBar value={percent} label={t.percentRead(percent)} />
          <span className="percent" data-testid="percent">
            {t.percentRead(percent)}
          </span>
          <div className="bar-actions">
            <IconButton icon="back" label={t.previousPage} onClick={() => void turn('previous')} />
            <IconButton icon="list" label={t.toc} onClick={() => setPanel('toc')} />
            <IconButton icon="type" label={t.appearance} onClick={() => setPanel('appearance')} />
            <IconButton icon="search" label={t.search} onClick={() => setPanel('search')} />
            <IconButton icon="next" label={t.nextPage} onClick={() => void turn('next')} />
          </div>
        </footer>
      ) : (
        <p className="footnote" data-testid="percent">
          {t.percentRead(percent)}
        </p>
      )}

      {panel === 'toc' && (
        <TocSheet
          items={engine.current?.toc ?? []}
          onPick={(href) => void jump((e) => e.goToHref(href))}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'search' && map && (
        <SearchSheet
          map={map}
          query={query}
          onQuery={setQuery}
          onPick={(hit) => void jump((e) => e.goToOffset(hit.section, hit.offset))}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'appearance' && (
        <AppearanceSheet preferences={preferences} onChange={applyPreferences} onClose={() => setPanel(null)} />
      )}

      {externalUrl !== null && (
        <Sheet title={t.externalLink} closeLabel={t.close} onClose={() => setExternalUrl(null)}>
          <p>{t.externalLinkBody}</p>
          <p className="url">{externalUrl}</p>
          <div className="actions">
            <Button kind="ghost" onClick={() => setExternalUrl(null)}>
              {t.cancel}
            </Button>
            <Button
              disabled={!/^(https?:|mailto:)/i.test(externalUrl)}
              onClick={() => {
                open(externalUrl, '_blank', 'noopener,noreferrer');
                setExternalUrl(null);
              }}
            >
              {t.open}
            </Button>
          </div>
        </Sheet>
      )}

      {askFinished && book && progress && (
        <Sheet title={t.askFinished} closeLabel={t.close} onClose={() => setAskFinished(false)}>
          <p>{t.askFinishedBody}</p>
          <div className="actions">
            <Button kind="ghost" onClick={() => setAskFinished(false)}>
              {t.notYet}
            </Button>
            <Button
              icon="check"
              onClick={() => {
                setAskFinished(false);
                library.finish(book, progress.cycleId).catch((e) => console.error('Not saved', e));
              }}
            >
              {t.yesFinished}
            </Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
