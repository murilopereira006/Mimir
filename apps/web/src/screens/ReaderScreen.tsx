import {
  bySize,
  type ContentMap,
  expandToParagraphs,
  expandToSentences,
  overlaps,
  quoteAt,
  sectionStarts,
  snapToWords,
  splitSentences,
} from '@mimir/core';
import type { Annotation, Book, Kind, Progress } from '@mimir/database';
import {
  createFoliateEngine,
  type Location,
  type Mark,
  type ReaderEngine,
  type Tab,
  type TextSelection,
} from '@mimir/reader';
import { Button, EmptyState, Icon, IconButton, ProgressBar, Sheet } from '@mimir/ui';
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { closeReader } from '../navigation.ts';
import { AnnotationSheet } from '../notes/AnnotationSheet.tsx';
import { colorOf, iconOf } from '../notes/categories.ts';
import { categoryOf, kindName } from '../notes/describe.ts';
import { KindBadge } from '../notes/NoteCard.tsx';
import { useNotes } from '../notes/useNotes.ts';
import type { Storage } from '../platform/index.ts';
import { publications } from '../platform/publications.ts';
import { DEFAULTS, type Preferences, parsePreferences, themeOf, toAppearance } from '../reader/appearance.ts';
import { loadMap } from '../reader/load-map.ts';
import { AppearanceSheet, SearchSheet, TocSheet } from '../reader/panels.tsx';
import { SelectionBar } from '../reader/SelectionBar.tsx';
import { ReadingSessionController } from '../reader/session.ts';
import { useSync } from '../sync/useSync.ts';

type Panel = 'toc' | 'search' | 'appearance' | null;

const prefersDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

const TOAST_MS = 6000;
const FOCUS_MS = 4000;
const BAR_HEIGHT = 150;

interface Toast {
  message: string;
  /** The mark just made, which can be undone. */
  id: string;
  /** A pencil that crosses the new one and may be joined to it. */
  crossing?: string;
  failed?: boolean;
}

export function ReaderScreen(props: { storage: Storage; fileId: string; focus: string | null; place: string | null }) {
  const { storage, fileId, focus, place } = props;
  const { library, notebook, deviceId } = storage;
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
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const [page, setPage] = useState<Location | null>(null);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [picking, setPicking] = useState<string[] | null>(null);
  const [more, setMore] = useState(false);
  const [placing, setPlacing] = useState(place);
  const [focused, setFocused] = useState(focus);
  const [leftHanded, setLeftHanded] = useState(false);
  const { revision } = useSync(storage.sync);
  const { notes, refresh } = useNotes(notebook, book?.editionId ?? null, revision);
  /** A position reached on another device, waiting for the user to decide. */
  const [elsewhere, setElsewhere] = useState<Progress | null>(null);

  useEffect(() => {
    const controller = session.current;
    if (!revision || !controller) return;
    library
      .progress(fileId)
      .then((stored) => {
        if (controller !== session.current) return;
        const moved = controller.farFrom(stored.offset) && stored.cfi !== null;
        controller.adopt(stored);
        if (moved) setElsewhere(stored);
      })
      .catch((error) => console.warn('Progress from the server was not read', error));
  }, [revision, library, fileId]);

  const turn = async (direction: 'next' | 'previous') => {
    session.current?.touch();
    const before = located.current;
    await engine.current?.[direction]();
    if (direction === 'next' && before === located.current) session.current?.turnedPastEnd();
  };
  const here = (a: Annotation) => a.fileId === fileId && a.anchor.status === 'placed';
  const find = (id: string) => notes?.annotations.find((a) => a.id === id);
  const favorites = (notes?.categories.filter((c) => c.favorite) ?? []).slice(0, 2);

  const dismissSelection = () => {
    setSelection(null);
    setMore(false);
    engine.current?.clearSelection();
  };

  /** Saves the selected passage, or opens the mark that is already there. */
  const mark = async (kind: Kind, categoryId?: string, thenComment = false) => {
    if (!selection || !notes || !book || !map) return;
    const { section, href, chapter, start, end, cfi } = selection;
    dismissSelection();
    const same = notes.annotations.find(
      (a) =>
        here(a) &&
        a.kind === kind &&
        a.postit?.categoryId === categoryId &&
        a.anchor.section === section &&
        a.anchor.start === start &&
        a.anchor.end === end,
    );
    if (same) return setEditing(same.id);
    const crossing =
      kind === 'pencil'
        ? notes.annotations.find(
            (a) => here(a) && a.kind === 'pencil' && a.anchor.section === section && overlaps(a.anchor, { start, end }),
          )
        : undefined;
    try {
      const id = await notebook.create({
        editionId: book.editionId,
        fileId,
        kind,
        quote: quoteAt({ index: section, href, text: chapter }, start, end),
        cfi,
        textIndexVersion: map.textIndexVersion,
        categoryId,
      });
      await refresh();
      if (thenComment) return setEditing(id);
      const name = notes.categories.find((c) => c.id === categoryId)?.name;
      setToast({
        id,
        crossing: crossing?.id,
        message: name ? t.savedAs(name) : kind === 'bookmark' ? t.savedBookmark : t.savedPencil,
      });
    } catch (error) {
      console.error('The mark was not saved', error);
      setToast({ id: '', message: t.notSaved, failed: true });
    }
  };

  const undo = async () => {
    if (!toast?.id) return;
    setToast(null);
    await notebook.remove(toast.id);
    // Undoing a mark that carries nothing typed leaves no trace; anything written goes to the trash.
    if (!(await notebook.get(toast.id))?.comment) await notebook.purge([toast.id]);
    await refresh();
  };

  const merge = async () => {
    if (!toast?.crossing || !page) return;
    const [first, second] = [find(toast.crossing), find(toast.id)];
    setToast(null);
    if (!first || !second) return;
    const quote = quoteAt(
      { index: first.anchor.section, href: first.anchor.href, text: page.chapter },
      Math.min(first.anchor.start, second.anchor.start),
      Math.max(first.anchor.end, second.anchor.end),
    );
    await notebook.merge(first, second, quote);
    await refresh();
  };

  const expand = (to: 'sentence' | 'paragraph') => {
    if (!selection) return;
    const { chapter, start, end } = selection;
    const [from, until] =
      to === 'sentence'
        ? expandToSentences({ sentences: splitSentences(chapter, map?.lang ?? '') }, start, end)
        : expandToParagraphs(chapter, start, end);
    setSelection({ ...selection, start: from, end: until });
    engine.current?.select(from, until);
  };

  const placeHere = async () => {
    if (!selection || !placing || !map) return;
    const { section, href, chapter, start, end } = selection;
    dismissSelection();
    await notebook.place(
      placing,
      fileId,
      quoteAt({ index: section, href, text: chapter }, start, end),
      map.textIndexVersion,
    );
    setPlacing(null);
    await refresh();
    setToast({ id: '', message: t.placed });
  };

  // The page shown has a bookmark when one starts inside it.
  const onPage = page ? [page.range[0] - page.sectionStart, page.range[1] - page.sectionStart] : null;
  const bookmark = notes?.annotations.find(
    (a) =>
      a.kind === 'bookmark' &&
      here(a) &&
      onPage &&
      a.anchor.section === page?.section &&
      a.anchor.start >= (onPage[0] ?? 0) &&
      a.anchor.start < (onPage[1] ?? 0),
  );
  const toggleBookmark = async () => {
    if (!page || !book || !map || !onPage) return;
    if (bookmark) {
      await notebook.remove(bookmark.id);
      return refresh();
    }
    const [start, end] = snapToWords(page.chapter, onPage[0] ?? 0, Math.min((onPage[0] ?? 0) + 80, onPage[1] ?? 0));
    await notebook.create({
      editionId: book.editionId,
      fileId,
      kind: 'bookmark',
      quote: quoteAt({ index: page.section, href: page.href, text: page.chapter }, start, end),
      cfi: page.cfi,
      textIndexVersion: map.textIndexVersion,
    });
    await refresh();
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
  const onKey = (key: string, ctrl: boolean) => {
    if (ctrl) {
      if (key.toLowerCase() === 'z') void undo();
      return;
    }
    if (selection && key.toLowerCase() === 'h') void mark('pencil');
    else if (selection && key.toLowerCase() === 'p') {
      const category = favorites[0] ?? notes?.categories[0];
      if (category) void mark('postit', category.id);
    } else if (selection && key === 'Escape') dismissSelection();
    else if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') void turn('next');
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
      const file = found && (await publications.get(found.sha256));
      if (!found || !file) throw new Error('The book is not on this device');
      const [stored, savedPreferences] = [
        await library.progress(fileId),
        parsePreferences(await library.preference('appearance')),
      ];
      setLeftHanded((await library.preference('hand')) === 'left');
      const contentMap = await loadMap(found.sha256, file);
      if (disposed || !container.current) return;
      setBook(found);
      setMap(contentMap);
      setProgress(stored);
      setPreferences(savedPreferences);
      const controller = new ReadingSessionController(library, contentMap, stored, deviceId, (next, ask) => {
        setProgress(next);
        if (ask) setAskFinished(true);
      });
      session.current = controller;
      created = createFoliateEngine(
        container.current,
        {
          onLocation: (location) => {
            located.current++;
            setPage(location);
            controller.location(location);
          },
          onTap: (x) => {
            if (x < 0.3) void handlers.current.turn('previous');
            else if (x > 0.7) void handlers.current.turn('next');
            else setBars((v) => !v);
          },
          onKey: (key, ctrl) => handlers.current.onKey(key, ctrl),
          onSelection: (next) => {
            setSelection(next);
            if (next) {
              controller.touch();
              setBars(false);
              setToast(null);
            } else setMore(false);
          },
          onMarkTap: (ids) => (ids.length === 1 ? setEditing(ids[0] ?? null) : setPicking(ids)),
          onTabs: setTabs,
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
      if (disposed) return;
      // After a change of file version there is no CFI, only the offset in the new text.
      if (!stored.cfi && stored.offset > 0) {
        const starts = sectionStarts(contentMap);
        const index = Math.max(
          0,
          starts.findLastIndex((at) => at <= stored.offset),
        );
        await created.goToOffset(index, stored.offset - (starts[index] ?? 0));
      }
      const target = focus ? await notebook.get(focus) : null;
      if (target?.fileId === fileId && target.anchor.status === 'placed') {
        controller.jumping();
        await created.goToOffset(target.anchor.section, target.anchor.start);
        setCanGoBack(true);
      }
      setState('ready');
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
      if (event.altKey || target.closest('input, textarea, select, dialog')) return;
      if (event.key === ' ' && target.closest('button')) return;
      handlers.current.onKey(event.key, event.ctrlKey || event.metaKey);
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
  }, [library, notebook, deviceId, fileId, focus]);

  const theme = themeOf(preferences, prefersDark());
  useEffect(() => {
    if (state !== 'ready' || !notes) return;
    const marks: Mark[] = notes.annotations
      .filter((a) => a.fileId === fileId && a.anchor.status === 'placed' && a.kind !== 'bookmark')
      .map((a) => ({
        id: a.id,
        section: a.anchor.section,
        start: a.anchor.start,
        end: a.anchor.end,
        exact: a.anchor.exact,
        kind: a.kind === 'pencil' ? 'underline' : 'highlight',
        color: a.kind === 'pencil' ? theme.pencil : colorOf(categoryOf(notes, a)?.color, theme.paper),
        tab: a.kind === 'postit',
      }));
    const target = marks.find((m) => m.id === focused);
    if (target) marks.push({ ...target, kind: 'focus', color: theme.link, tab: false });
    engine.current?.setMarks(marks);
  }, [state, notes, theme, fileId, focused]);

  useEffect(() => {
    if (!focused || state !== 'ready') return;
    const timer = setTimeout(() => setFocused(null), FOCUS_MS);
    return () => clearTimeout(timer);
  }, [focused, state]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const applyPreferences = (next: Preferences) => {
    setPreferences(next);
    engine.current?.setAppearance(toAppearance(next, prefersDark()));
    library.setPreference('appearance', JSON.stringify(next)).catch((e) => console.error('Not saved', e));
  };

  const percent = progress?.percentage ?? 0;

  return (
    <main
      className={leftHanded ? 'reader left-handed' : 'reader'}
      style={{ background: theme.background, color: theme.foreground }}
    >
      <div className="page" ref={container} />

      {bookmark && <span className="fold" aria-hidden="true" />}

      {notes &&
        tabs.map((tab) => {
          const own = tab.ids.map(find).filter((a): a is Annotation => Boolean(a));
          const [first] = own;
          if (!first) return null;
          const category = categoryOf(notes, first);
          return (
            <button
              type="button"
              key={tab.ids.join()}
              className="margin-tab"
              style={{ top: (container.current?.offsetTop ?? 0) + tab.y - 8 }}
              aria-label={own.length === 1 ? t.openTab(kindName(notes, first)) : t.openTabs(own.length)}
              onClick={() => (own.length === 1 ? setEditing(first.id) : setPicking(tab.ids))}
            >
              <span style={{ background: colorOf(category?.color, theme.paper) }}>
                <Icon name={iconOf(category?.icon)} size={16} />
                {own.length > 1 && <small>{own.length}</small>}
              </span>
            </button>
          );
        })}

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

      {elsewhere && (
        <div className="toast elsewhere" role="status">
          <span>{t.readElsewhere(elsewhere.percentage)}</span>
          <button
            type="button"
            onClick={() => {
              const { cfi } = elsewhere;
              setElsewhere(null);
              if (cfi) void jump((e) => e.goToHref(cfi));
            }}
          >
            {t.goThere}
          </button>
          <button type="button" onClick={() => setElsewhere(null)}>
            {t.stayHere}
          </button>
        </div>
      )}

      {bars ? (
        <header className="bar bar-top">
          <IconButton icon="back" label={t.back} onClick={closeReader} />
          <div className="bar-title">
            <strong>{book?.title}</strong>
            <small>{book?.authors}</small>
          </div>
          {state === 'ready' && (
            <IconButton
              icon="bookmark"
              label={bookmark ? t.removeBookmark : t.addBookmark}
              aria-pressed={Boolean(bookmark)}
              onClick={() => void toggleBookmark()}
            />
          )}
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

      {placing && !selection && (
        <p className="toast" role="status">
          {t.placing}
          <button type="button" onClick={() => setPlacing(null)}>
            {t.cancel}
          </button>
        </p>
      )}

      {selection && !more && (
        <SelectionBar
          top={(() => {
            const offset = container.current?.offsetTop ?? 0;
            // Clear of the Android selection handles.
            const below = offset + selection.box.bottom + 32;
            if (below + BAR_HEIGHT < innerHeight) return below;
            const above = offset + selection.box.top - BAR_HEIGHT;
            return offset + selection.box.bottom < innerHeight - BAR_HEIGHT - 32 ? null : Math.max(8, above);
          })()}
          favorites={favorites}
          placing={placing !== null}
          onPencil={() => void mark('pencil')}
          onPostIt={(id) => void mark('postit', id)}
          onMore={() => setMore(true)}
          onSentence={() => expand('sentence')}
          onParagraph={() => expand('paragraph')}
          onPlace={() => void placeHere()}
        />
      )}

      {more && selection && notes && (
        <Sheet title={t.markAs} closeLabel={t.close} onClose={() => setMore(false)}>
          <ul className="list">
            {notes.categories.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => void mark('postit', c.id)}>
                  <span className="swatch" style={{ background: colorOf(c.color) }}>
                    <Icon name={iconOf(c.icon)} size={18} />
                  </span>
                  {c.name}
                </button>
              </li>
            ))}
            {favorites[0] && (
              <li>
                <button type="button" onClick={() => void mark('postit', favorites[0]?.id, true)}>
                  <Icon name="chat" size={18} />
                  {t.markWithComment}
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(selection.chapter.slice(selection.start, selection.end))
                    .catch((error) => console.warn('Not copied', error));
                  dismissSelection();
                }}
              >
                <Icon name="notebook" size={18} />
                {t.copy}
              </button>
            </li>
          </ul>
          <p className="count">{t.privateHint}</p>
        </Sheet>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>
            {toast.crossing ? t.crossing : toast.message}
            {!toast.failed && <small>{t.private}</small>}
          </span>
          {toast.id && (
            <>
              <button type="button" onClick={() => void undo()}>
                {t.undo}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(toast.id);
                  setToast(null);
                }}
              >
                {t.comment}
              </button>
              {toast.crossing && (
                <button type="button" onClick={() => void merge()}>
                  {t.merge}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {picking && notes && (
        <Sheet title={t.marksHere(picking.length)} closeLabel={t.close} onClose={() => setPicking(null)}>
          <ul className="list">
            {bySize(
              picking
                .map(find)
                .filter((a): a is Annotation => Boolean(a))
                .map((a) => ({ start: a.anchor.start, end: a.anchor.end, note: a })),
            ).map(({ note }) => (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => {
                    setPicking(null);
                    setEditing(note.id);
                  }}
                >
                  <KindBadge notes={notes} note={note} />
                  <q>{note.anchor.exact}</q>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {editing &&
        notes &&
        (() => {
          const note = find(editing);
          return note ? (
            <AnnotationSheet
              key={note.id}
              storage={storage}
              notes={notes}
              note={note}
              onChanged={() => void refresh()}
              onClose={() => setEditing(null)}
            />
          ) : null;
        })()}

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
