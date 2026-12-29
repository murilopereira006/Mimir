/**
 * Keeps this device in step with the server, when there is one. Nothing in the app waits for it: a
 * server that is off only means the queue grows (ARCHITECTURE 6).
 */
import type { Library, LocalDatabase } from '@mimir/database';
import { ApiClient, ApiError, normalizeAddress, SyncClient, type SyncStatus, type TokenStore } from '@mimir/sync';
import { readFile } from '../platform/files.ts';

export interface Connection {
  url: string;
  username: string;
  userId: string;
}

export interface SyncState {
  connection: Connection | null;
  phase: 'off' | 'idle' | 'syncing' | 'offline' | 'error' | 'signed-out';
  status: SyncStatus;
  /** Grows when something arrived, so screens read again. */
  revision: number;
}

export type ConnectError = 'address' | 'unreachable' | 'not-mimir' | 'version' | 'credentials' | 'too-many' | 'unknown';

/** How often changes made elsewhere are asked for while the app is on screen. */
const INTERVAL_MS = 6000;
/** The timer only runs with the app on screen, so a returned server is noticed within a minute. */
const MAX_WAIT_MS = 60_000;
const PREFERENCE = 'server';

export const connectError = (error: unknown): ConnectError => {
  if (error instanceof ApiError) {
    if (error.code === 'not-mimir' || error.code === 'version') return error.code;
    if (error.status === 401) return 'credentials';
    if (error.status === 429) return 'too-many';
    if (error.status === 404) return 'not-mimir';
    return 'unknown';
  }
  return 'unreachable';
};

const isConnection = (value: unknown): value is Connection =>
  typeof value === 'object' &&
  value !== null &&
  ['url', 'username', 'userId'].every((key) => typeof (value as Record<string, unknown>)[key] === 'string');

export class SyncController {
  private state: SyncState = {
    connection: null,
    phase: 'off',
    status: { pending: 0, problems: 0, conflicts: 0 },
    revision: 0,
  };
  private readonly listeners = new Set<() => void>();
  private readonly client: SyncClient;
  private api: ApiClient | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private running: Promise<void> | null = null;

  constructor(
    db: LocalDatabase,
    private readonly library: Library,
    private readonly deviceId: string,
    private readonly tokens: TokenStore,
  ) {
    this.client = new SyncClient(db, deviceId);
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  readonly snapshot = () => this.state;

  private set(patch: Partial<SyncState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  /** The signed-in API, for screens that ask the server for something. */
  get server(): ApiClient | null {
    return this.api;
  }

  async start(): Promise<void> {
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    const saved: unknown = JSON.parse((await this.library.preference(PREFERENCE)) ?? 'null');
    if (!isConnection(saved)) return;
    this.api = new ApiClient(saved.url, this.tokens);
    // Not "idle": nothing has been confirmed with the server yet.
    this.set({ connection: saved, phase: 'syncing' });
    void this.now();
  }

  stop(): void {
    clearTimeout(this.timer);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    this.api = null;
  }

  private readonly wake = () => {
    if (document.visibilityState === 'hidden') return;
    this.failures = 0;
    void this.now();
  };

  private schedule(): void {
    clearTimeout(this.timer);
    if (!this.api || this.state.phase === 'signed-out' || document.visibilityState === 'hidden') return;
    const wait = this.failures ? Math.min(MAX_WAIT_MS, 5000 * 2 ** (this.failures - 1)) : INTERVAL_MS;
    this.timer = setTimeout(() => void this.now(), wait * (0.9 + Math.random() * 0.2));
  }

  /** Exchanges changes and files. Failures are a state to show, never an exception. */
  now(): Promise<void> {
    const api = this.api;
    if (!api || this.state.phase === 'signed-out') return Promise.resolve();
    this.running ??= this.exchange(api).finally(() => {
      this.running = null;
      this.schedule();
    });
    return this.running;
  }

  private async exchange(api: ApiClient): Promise<void> {
    clearTimeout(this.timer);
    try {
      const { pending } = await this.client.status();
      if (pending) this.set({ phase: 'syncing' });
      const { received } = await this.client.sync(api);
      await this.sendFiles(api);
      this.failures = 0;
      const status = await this.client.status();
      this.set({ phase: 'idle', status, revision: this.state.revision + (received ? 1 : 0) });
    } catch (error) {
      this.failures++;
      const signedOut = error instanceof ApiError && error.status === 401;
      const unreachable = !(error instanceof ApiError) || error.status >= 502;
      if (!unreachable && !signedOut) console.warn('Synchronization failed', error);
      this.set({
        phase: signedOut ? 'signed-out' : unreachable ? 'offline' : 'error',
        status: await this.client.status(),
      });
    }
  }

  /** A book whose file cannot be sent now does not stop the others or the notes. */
  private async sendFiles(api: ApiClient): Promise<void> {
    for (const sha of await this.client.filesToSend()) {
      const file = await readFile('books', sha);
      if (!file) continue;
      try {
        if (!(await api.hasBlob(sha))) await api.putBlob(sha, file);
        await this.client.fileSent(sha);
      } catch (error) {
        console.warn('A book file was not sent', error);
      }
    }
  }

  /** Checks that there is a Mimir server at the address. */
  async test(address: string): Promise<void> {
    const url = normalizeAddress(address);
    if (!url) throw new ApiError(0, 'address');
    await new ApiClient(url, this.tokens).server();
  }

  async connect(address: string, username: string, password: string, deviceName: string): Promise<void> {
    const url = normalizeAddress(address);
    if (!url) throw new ApiError(0, 'address');
    const api = new ApiClient(url, this.tokens);
    await api.server();
    const login = await api.login(username, password, deviceName, this.deviceId);
    const connection = { url, username: login.username, userId: login.userId };
    await this.running;
    await this.client.attach(`${url}|${login.userId}`);
    await this.library.setPreference(PREFERENCE, JSON.stringify(connection));
    this.api = api;
    this.failures = 0;
    this.set({ connection, phase: 'syncing' });
    void this.now();
  }

  /** Leaves the server. Everything on the device stays. */
  async disconnect(): Promise<void> {
    await this.api?.logout();
    await this.running;
    await this.library.setPreference(PREFERENCE, 'null');
    this.api = null;
    clearTimeout(this.timer);
    this.set({ connection: null, phase: 'off' });
  }

  recovered() {
    return this.client.recovered();
  }

  discardRecovered(id: string) {
    return this.client.discardRecovered(id);
  }
}
