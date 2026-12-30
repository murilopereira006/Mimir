/**
 * Keeps progress and the reading session of the open book. No React: the screen only forwards events.
 */
import {
  ASK_FINISHED_AT,
  type ContentMap,
  mergeRanges,
  type Range,
  ReadingTracker,
  readingPercentage,
  textLength,
} from '@mimir/core';
import type { Library, Progress } from '@mimir/database';
import type { Location } from '@mimir/reader';

/** Without interaction for this long, reading time stops counting (READER_SPECIFICATION 6.4). */
const IDLE_MS = 5 * 60_000;

export class ReadingSessionController {
  private readonly tracker = new ReadingTracker();
  private readonly total: number;
  /** The newest position not yet handed to the database. */
  private unsaved: Progress | null = null;
  private saving = false;
  private startedAt: number;
  private lastActivity: number;
  private activeMs = 0;
  private fromOffset: number;
  private end = 0;

  constructor(
    private readonly library: Library,
    private readonly map: ContentMap,
    public progress: Progress,
    private readonly deviceId: string,
    private readonly onProgress: (progress: Progress, askFinished: boolean) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.total = textLength(map);
    this.startedAt = this.lastActivity = now();
    this.fromOffset = progress.offset;
  }

  /** What was read on another device joins what was read here. The position is not moved. */
  adopt(other: Progress): void {
    const readRanges = mergeRanges([...this.progress.readRanges, ...other.readRanges]);
    this.progress = {
      ...this.progress,
      readRanges,
      percentage: Math.max(this.progress.percentage, other.percentage),
      furthestOffset: Math.max(this.progress.furthestOffset, other.furthestOffset),
    };
  }

  /** True when the other position is more than 1% of the book away (SYNC_PROTOCOL 5). */
  farFrom(offset: number): boolean {
    return Math.abs(offset - this.progress.offset) > this.total / 100;
  }

  touch(): void {
    const at = this.now();
    this.activeMs += Math.min(at - this.lastActivity, IDLE_MS);
    this.lastActivity = at;
  }

  location(location: Location): void {
    const at = this.now();
    let read: Range[] = [];
    if (location.reflowed) this.tracker.reflow(location.range, at);
    else {
      this.touch();
      read = this.tracker.show(location.range, at);
    }
    this.end = location.range[1];
    this.update({ cfi: location.cfi, offset: location.range[0] }, read);
  }

  /** The reader asked for the next page and there is none. */
  turnedPastEnd(): void {
    if (this.end >= this.total - 1) this.update({}, this.tracker.finishPage(this.now()));
  }

  /** Before jumping: what is on screen was not advanced from. */
  jumping(): void {
    this.tracker.reset();
  }

  private update(patch: Partial<Progress>, read: Range[]): void {
    const readRanges = mergeRanges([...this.progress.readRanges, ...read]);
    const percentage = readingPercentage(this.map, readRanges);
    const askFinished = !this.progress.askedFinished && read.length > 0 && percentage >= ASK_FINISHED_AT;
    this.progress = {
      ...this.progress,
      ...patch,
      readRanges,
      percentage,
      furthestOffset: Math.max(this.progress.furthestOffset, readRanges.at(-1)?.[1] ?? 0),
      askedFinished: this.progress.askedFinished || askFinished,
    };
    this.save();
    this.onProgress(this.progress, askFinished);
  }

  /**
   * One write at a time, and only the newest position waits: each snapshot holds everything before it,
   * so turning pages faster than the disk writes builds no backlog that closing the app could lose.
   */
  private save(): void {
    this.unsaved = this.progress;
    if (!this.saving) this.writeNext();
  }

  private writeNext(): void {
    this.saving = this.unsaved !== null;
    if (this.saving) void this.flush().finally(() => this.writeNext());
  }

  /** Hands the waiting position to the database now; it applies calls in the order it gets them. */
  private flush(): Promise<void> {
    const snapshot = this.unsaved;
    if (!snapshot) return Promise.resolve();
    this.unsaved = null;
    return this.library.saveProgress(snapshot).catch((error) => console.error('Progress was not saved', error));
  }

  /** The app went to the background or the book was closed. */
  pause(): void {
    // The next screen, or the system closing the app, must not come before the last position.
    void this.flush();
    this.tracker.setActive(false, this.now());
    this.touch();
    if (this.activeMs >= 1000) {
      const session = {
        cycleId: this.progress.cycleId,
        deviceId: this.deviceId,
        startedAt: this.startedAt,
        endedAt: this.lastActivity,
        activeMs: this.activeMs,
        fromOffset: this.fromOffset,
        toOffset: this.progress.offset,
      };
      this.library.addSession(session).catch((error) => console.error('The session was not saved', error));
    }
    this.activeMs = 0;
  }

  resume(): void {
    this.tracker.setActive(true, this.now());
    this.startedAt = this.lastActivity = this.now();
    this.fromOffset = this.progress.offset;
  }
}
