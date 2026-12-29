/** The API over HTTP, with the tokens kept fresh (SECURITY 3). */
import { type Operation, PROTOCOL_VERSION, type PullResponse, type PushResponse, type Transport } from './protocol.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`API ${status} ${code}`);
  }
}

export interface ServerInfo {
  name: 'mimir';
  protocol: number;
}

export interface Login {
  accessToken: string;
  /** Absent in the browser, where it travels in an HttpOnly cookie. */
  refreshToken?: string;
  userId: string;
  username: string;
  deviceId: string;
}

export interface Device {
  id: string;
  name: string;
  createdAt: number;
  lastSeenAt: number;
  current: boolean;
}

export interface CatalogEntry {
  id: string;
  name: string;
  folder: string;
  sizeBytes: number;
}

/** Where the refresh token lives. In the browser it is the cookie, and this holds nothing. */
export interface TokenStore {
  web: boolean;
  get(): Promise<string | null>;
  set(token: string | null): Promise<void>;
}

/** "mimir.home:8443" becomes "https://mimir.home:8443"; plain HTTP is only for this machine. */
export function normalizeAddress(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

const TIMEOUT_MS = 20_000;

export class ApiClient implements Transport {
  private access: string | null = null;
  private refreshing: Promise<void> | null = null;

  constructor(
    readonly base: string,
    private readonly tokens: TokenStore,
    private readonly request: (url: string, init?: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
  ) {}

  private async call(path: string, init: RequestInit = {}, timeout = TIMEOUT_MS): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.access) headers.set('authorization', `Bearer ${this.access}`);
    return this.request(`${this.base}${path}`, {
      ...init,
      headers,
      credentials: this.tokens.web ? 'same-origin' : 'omit',
      signal: AbortSignal.timeout(timeout),
    });
  }

  private async fail(response: Response): Promise<never> {
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
    throw new ApiError(response.status, typeof body?.error === 'string' ? body.error : 'error');
  }

  /** A call that needs a signed-in device; an expired access token is renewed once. */
  private async authorized(path: string, init: RequestInit = {}, timeout = TIMEOUT_MS): Promise<Response> {
    if (!this.access) await this.refresh();
    let response = await this.call(path, init, timeout);
    if (response.status === 401) {
      this.access = null;
      await this.refresh();
      response = await this.call(path, init, timeout);
    }
    if (!response.ok && response.status !== 206) await this.fail(response);
    return response;
  }

  private json(body: unknown): RequestInit {
    return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  }

  /** Is there a compatible Mimir at this address? */
  async server(): Promise<ServerInfo> {
    const response = await this.call('/v1/server', {}, 8000);
    if (!response.ok) await this.fail(response);
    const info = (await response.json()) as Partial<ServerInfo>;
    if (info.name !== 'mimir') throw new ApiError(response.status, 'not-mimir');
    if (info.protocol !== PROTOCOL_VERSION) throw new ApiError(response.status, 'version');
    return info as ServerInfo;
  }

  async login(username: string, password: string, deviceName: string, deviceId: string): Promise<Login> {
    const response = await this.call(
      '/v1/auth/login',
      this.json({ username, password, deviceName, deviceId, web: this.tokens.web }),
    );
    if (!response.ok) await this.fail(response);
    const login = (await response.json()) as Login;
    this.access = login.accessToken;
    await this.tokens.set(login.refreshToken ?? null);
    return login;
  }

  /** Refresh tokens are used once, so two calls must never renew at the same time. */
  private refresh(): Promise<void> {
    this.refreshing ??= (async () => {
      const refreshToken = await this.tokens.get();
      if (!this.tokens.web && !refreshToken) throw new ApiError(401, 'signed-out');
      const response = await this.call('/v1/auth/refresh', this.json(refreshToken ? { refreshToken } : {}));
      if (!response.ok) await this.fail(response);
      const login = (await response.json()) as Login;
      this.access = login.accessToken;
      if (login.refreshToken) await this.tokens.set(login.refreshToken);
    })().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  async logout(): Promise<void> {
    await this.authorized('/v1/auth/logout', { method: 'POST' }).catch((error) =>
      console.warn('The server was not told about the logout', error),
    );
    this.access = null;
    await this.tokens.set(null);
  }

  async devices(): Promise<Device[]> {
    return (await this.authorized('/v1/devices')).json() as Promise<Device[]>;
  }

  async revoke(deviceId: string): Promise<void> {
    await this.authorized(`/v1/devices/${encodeURIComponent(deviceId)}`, { method: 'DELETE' });
  }

  async push(operations: readonly Operation[]): Promise<PushResponse> {
    return (await this.authorized('/v1/sync/push', this.json({ operations }))).json() as Promise<PushResponse>;
  }

  async pull(cursor: number, limit: number): Promise<PullResponse> {
    return (await this.authorized(`/v1/sync/pull?cursor=${cursor}&limit=${limit}`)).json() as Promise<PullResponse>;
  }

  async hasBlob(sha256: string): Promise<boolean> {
    try {
      await this.authorized(`/v1/blobs/${sha256}`, { method: 'HEAD' });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  }

  async putBlob(sha256: string, file: Blob): Promise<void> {
    await this.authorized(`/v1/blobs/${sha256}`, { method: 'PUT', body: file }, 10 * 60_000);
  }

  async getBlob(sha256: string): Promise<Blob> {
    return (await this.authorized(`/v1/blobs/${sha256}`, {}, 10 * 60_000)).blob();
  }

  async catalog(): Promise<CatalogEntry[]> {
    return (await this.authorized('/v1/catalog')).json() as Promise<CatalogEntry[]>;
  }

  async catalogFile(id: string): Promise<Blob> {
    return (await this.authorized(`/v1/catalog/${encodeURIComponent(id)}`, {}, 10 * 60_000)).blob();
  }
}
