/**
 * Keeps this device in step with the server, when there is one. Nothing in the app waits for it: a
 * server that is off only means the queue grows (ARCHITECTURE 6).
 */
import type { LocalDatabase, ServerSource, Sources } from '@mimir/database';
import type { ServerInfo } from '@mimir/protocol';
import {
  ApiClient,
  ApiError,
  isUnencrypted,
  normalizeAddress,
  SyncClient,
  type SyncStatus,
  type TokenStore,
} from '@mimir/sync-client';
import { allowLocalNetwork } from '../platform/network.ts';
import { publications } from '../platform/publications.ts';

export interface SyncState {
  /** Every server this device is connected to. */
  servers: ServerSource[];
  /** The one that keeps notes and progress, if the user chose one. */
  connection: ServerSource | null;
  phase: 'off' | 'idle' | 'syncing' | 'offline' | 'error' | 'signed-out';
  status: SyncStatus;
  /** Grows when something arrived, so screens read again. */
  revision: number;
}

export type ConnectError =
  | 'address'
  | 'unreachable'
  | 'not-mimir'
  | 'version'
  | 'credentials'
  | 'too-many'
  | 'forbidden'
  | 'signed-out'
  | 'weak-password'
  | 'username-taken'
  | 'already-member'
  | 'owner-required'
  | 'other-server'
  | 'unencrypted'
  | 'local-network'
  | 'invite'
  | 'unknown';

/** How often changes made elsewhere are asked for while the app is on screen. */
const INTERVAL_MS = 6000;
/** The timer only runs with the app on screen, so a returned server is noticed within a minute. */
const MAX_WAIT_MS = 60_000;

const CODES = [
  'address',
  'not-mimir',
  'version',
  'forbidden',
  'signed-out',
  'weak-password',
  'username-taken',
  'already-member',
  'owner-required',
  'other-server',
  'unencrypted',
  'local-network',
] as const;

export const connectError = (error: unknown): ConnectError => {
  if (!(error instanceof ApiError)) return 'unreachable';
  const code = CODES.find((c) => c === error.code);
  if (code) return code;
  if (error.code.startsWith('invite-')) return 'invite';
  if (error.status === 401) return 'credentials';
  if (error.status === 429) return 'too-many';
  if (error.status === 404) return 'not-mimir';
  return 'unknown';
};

export interface SignIn {
  address: string;
  username: string;
  password: string;
  deviceName: string;
  /** Send notes and progress to this server. Off unless the user says so. */
  keepNotes: boolean;
  /** The user read that this address has no encryption and wants to go on. */
  acceptedPlain: boolean;
}

/** No password or invitation leaves for an unencrypted address before the user accepts it. */
function requireConsent(url: string, accepted: boolean): void {
  if (!accepted && isUnencrypted(url)) throw new ApiError(0, 'unencrypted');
}

export class SyncController {
  private state: SyncState = {
    servers: [],
    connection: null,
    phase: 'off',
    status: { pending: 0, problems: 0, conflicts: 0 },
    revision: 0,
  };
  private readonly listeners = new Set<() => void>();
  private readonly client: SyncClient;
  private api: ApiClient | null = null;
  private readonly clients = new Map<string, ApiClient>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private running: Promise<void> | null = null;

  constructor(
    db: LocalDatabase,
    private readonly sources: Sources,
    private readonly deviceId: string,
    private readonly tokens: (key: string) => TokenStore,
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

  /** The client of one server. Each has its own session, so nothing crosses from one to another. */
  clientFor(server: ServerSource): ApiClient {
    let client = this.clients.get(server.id);
    if (!client || client.base !== server.url) {
      client = new ApiClient(server.url, this.tokens(server.tokenKey), undefined, server.serverId);
      this.clients.set(server.id, client);
    }
    return client;
  }

  /** The API of the server that keeps the notes. */
  get server(): ApiClient | null {
    return this.api;
  }

  async start(): Promise<void> {
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    await this.load();
  }

  /** Reads the servers again and synchronizes with the one chosen for the notes. */
  private async load(): Promise<void> {
    const servers = await this.sources.servers();
    const connection = servers.find((s) => s.sync) ?? null;
    clearTimeout(this.timer);
    this.failures = 0;
    if (!connection) {
      this.api = null;
      this.set({ servers, connection, phase: 'off' });
      return;
    }
    await this.client.attach(`${connection.url}|${connection.userId}`);
    this.api = this.clientFor(connection);
    // Not "idle": nothing has been confirmed with the server yet.
    this.set({ servers, connection, phase: 'syncing' });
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
    // Coming back may mean another network.
    for (const client of this.clients.values()) client.forgetAccess();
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
      const file = await publications.get(sha);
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
  async test(address: string): Promise<ServerInfo> {
    const url = normalizeAddress(address);
    if (!url) throw new ApiError(0, 'address');
    await allowLocalNetwork(url);
    // A probe carries no session.
    return new ApiClient(url, this.tokens('probe')).server();
  }

  /** A client with no session, for what an invitation allows before there is an account. */
  anonymous(address: string, acceptedPlain: boolean): ApiClient {
    const url = normalizeAddress(address);
    if (!url) throw new ApiError(0, 'address');
    requireConsent(url, acceptedPlain);
    return new ApiClient(url, this.tokens('probe'));
  }

  /** Signs in to a server, adding it when it is new. Other servers are not touched. */
  async connect({ address, username, password, deviceName, keepNotes, acceptedPlain }: SignIn): Promise<ServerSource> {
    const url = normalizeAddress(address);
    if (!url) throw new ApiError(0, 'address');
    requireConsent(url, acceptedPlain);
    const info = await this.test(url);
    // The session goes to a slot of its own, known only after the server says who signed in.
    let token: string | null = null;
    const held: TokenStore = {
      web: this.tokens('probe').web,
      get: async () => token,
      set: async (value) => {
        token = value;
      },
    };
    const login = await new ApiClient(url, held).login(username, password, deviceName, this.deviceId);
    const server = await this.sources.save(
      { url, username: login.username, userId: login.userId, serverId: info.serverId ?? null },
      new URL(url).hostname,
    );
    await this.tokens(server.tokenKey).set(token);
    this.clients.delete(server.id);
    await this.running;
    if (keepNotes) await this.sources.keepNotesOn(server.id);
    await this.load();
    return server;
  }

  /** Ends the session and keeps the server in the list. Everything on the device stays. */
  async signOut(server: ServerSource): Promise<void> {
    await this.clientFor(server).logout();
    this.clients.delete(server.id);
    await this.running;
    await this.load();
  }

  async remove(server: ServerSource): Promise<void> {
    await this.clientFor(server).logout();
    this.clients.delete(server.id);
    await this.running;
    await this.sources.remove(server.id);
    await this.load();
  }

  async rename(server: ServerSource, name: string): Promise<void> {
    await this.sources.rename(server.id, name);
    await this.load();
  }

  async keepNotesOn(id: string | null): Promise<void> {
    await this.running;
    await this.sources.keepNotesOn(id);
    await this.load();
  }

  recovered() {
    return this.client.recovered();
  }

  discardRecovered(id: string) {
    return this.client.discardRecovered(id);
  }
}
