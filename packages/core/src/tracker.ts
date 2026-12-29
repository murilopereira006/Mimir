/**
 * Decides what was really read (READER_SPECIFICATION 6.2): a passage counts when it stayed on screen
 * long enough and the reader then moved forward from it. Jumps and going back record nothing.
 */
import { minDwellMs } from './progress.ts';
import { mergeRanges, type Range } from './ranges.ts';

/** Distance between the end of a page and the start of the next one that is still "the next page". */
const CONTIGUITY = 200;

interface Seen {
  start: number;
  end: number;
  since: number;
  /** Length of the screenful it arrived with, which sets the time it has to stay. */
  page: number;
}

export class ReadingTracker {
  private seen: Seen[] = [];
  private visible: Range | null = null;
  private hiddenAt: number | null = null;

  /** A new screenful is visible. Returns the ranges that now count as read. */
  show(range: Range, now: number): Range[] {
    const previous = this.visible;
    const forward = previous !== null && range[0] > previous[0] && range[0] <= previous[1] + CONTIGUITY;
    const read = forward ? this.collect(range[0], now) : [];
    this.replace(range, now);
    return read;
  }

  /** The reader turned past the last page: everything visible was advanced from. */
  finishPage(now: number): Range[] {
    return this.visible ? this.collect(this.visible[1], now) : [];
  }

  /** Call before a jump (contents, search, link, back): what is on screen is not advanced from. */
  reset(): void {
    this.seen = [];
    this.visible = null;
  }

  /** Layout changed (font, rotation): keep the time already spent, record nothing. */
  reflow(range: Range, now: number): void {
    this.replace(range, now);
  }

  /** Time with the app in the background does not count. */
  setActive(active: boolean, now: number): void {
    if (!active) this.hiddenAt ??= now;
    else if (this.hiddenAt !== null) {
      for (const s of this.seen) s.since += now - this.hiddenAt;
      this.hiddenAt = null;
    }
  }

  private collect(upTo: number, now: number): Range[] {
    return mergeRanges(
      this.seen
        .filter((s) => s.start < upTo && now - s.since >= minDwellMs(s.page))
        .map((s) => [s.start, Math.min(s.end, upTo)] as const),
    );
  }

  private replace([start, end]: Range, now: number): void {
    const kept = this.seen
      .map((s) => ({ ...s, start: Math.max(s.start, start), end: Math.min(s.end, end) }))
      .filter((s) => s.end > s.start);
    let at = start;
    const fresh: Seen[] = [];
    for (const s of [...kept].sort((a, b) => a.start - b.start)) {
      if (s.start > at) fresh.push({ start: at, end: s.start, since: now, page: end - start });
      at = Math.max(at, s.end);
    }
    if (end > at) fresh.push({ start: at, end, since: now, page: end - start });
    this.seen = [...kept, ...fresh];
    this.visible = [start, end];
  }
}
