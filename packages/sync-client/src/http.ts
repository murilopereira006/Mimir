/** The API over HTTP, with the tokens kept fresh (SECURITY 3). */
import {
  type CreatedInvitation,
  type Device,
  type Invitation,
  type InvitationPreview,
  type Library,
  type LibraryEntry,
  type Login,
  type Me,
  type Member,
  type NewInvitation,
  type Operation,
  PROTOCOL_VERSION,
  type PullResponse,
  type PushResponse,
  type Registration,
  type Role,
  type ServerInfo,
  type Transport,
} from '@mimir/protocol';
import { isUnencrypted } from './address.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`API ${status} ${code}`);
  }
}

/** A book of the shared folder, as servers without libraries list it. */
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

const TIMEOUT_MS = 20_000;

export class ApiClient implements Transport {
  private access: string | null = null;
  private refreshing: Promise<void> | null = null;

  constructor(
    readonly base: string,
    private readonly tokens: TokenStore,
    private readonly request: (url: string, init?: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
    /** The `serverId` seen when signing in, checked again before a session crosses plain HTTP. */
    private readonly serverId: string | null = null,
  ) {}

  /** To be called when the network may have changed: the next call checks the server again. */
  forgetAccess(): void {
    this.access = null;
  }

  private async call(path: string, init: RequestInit = {}, timeout = TIMEOUT_MS): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.access) headers.set('authorization', `Bearer ${this.access}`);
    return this.request(`${this.base}${path}`, {
      ...init,
      headers,
      // A token is for one origin; a redirect could carry it to another.
      redirect: 'error',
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
      // On another network the same private address may be someone else's machine. This does not stop
      // an impostor that copies the identifier; only HTTPS does.
      if (this.serverId && isUnencrypted(this.base) && (await this.server()).serverId !== this.serverId) {
        throw new ApiError(503, 'other-server');
      }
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

  private async read<T>(path: string, init: RequestInit = {}): Promise<T> {
    return (await this.authorized(path, init)).json() as Promise<T>;
  }

  private async remove(path: string): Promise<void> {
    await this.authorized(path, { method: 'DELETE' });
  }

  me(): Promise<Me> {
    return this.read('/v1/me');
  }

  libraries(): Promise<Library[]> {
    return this.read('/v1/libraries');
  }

  entries(library: string): Promise<LibraryEntry[]> {
    return this.read(`${libraryPath(library)}/entries`);
  }

  async entryFile(library: string, entry: string): Promise<Blob> {
    const path = `${libraryPath(library)}/entries/${encodeURIComponent(entry)}/file`;
    return (await this.authorized(path, {}, 10 * 60_000)).blob();
  }

  members(library: string): Promise<Member[]> {
    return this.read(`${libraryPath(library)}/members`);
  }

  async setRole(library: string, user: string, role: Role): Promise<void> {
    await this.authorized(`${libraryPath(library)}/members/${encodeURIComponent(user)}`, {
      ...this.json({ role }),
      method: 'PATCH',
    });
  }

  removeMember(library: string, user: string): Promise<void> {
    return this.remove(`${libraryPath(library)}/members/${encodeURIComponent(user)}`);
  }

  leave(library: string): Promise<void> {
    return this.remove(`${libraryPath(library)}/members/me`);
  }

  invitations(library: string): Promise<Invitation[]> {
    return this.read(`${libraryPath(library)}/invitations`);
  }

  invite(library: string, invitation: NewInvitation): Promise<CreatedInvitation> {
    return this.read(`${libraryPath(library)}/invitations`, this.json(invitation));
  }

  revokeInvitation(library: string, id: string): Promise<void> {
    return this.remove(`${libraryPath(library)}/invitations/${encodeURIComponent(id)}`);
  }

  acceptInvitation(token: string): Promise<Library> {
    return this.read('/v1/invitations/accept', this.json({ token }));
  }

  async declineInvitation(token: string): Promise<void> {
    await this.authorized('/v1/invitations/decline', this.json({ token }));
  }

  private async anonymous<T>(path: string, body: unknown): Promise<T> {
    const response = await this.call(path, this.json(body));
    if (!response.ok) await this.fail(response);
    return (await response.json()) as T;
  }

  /** What an invitation offers, before there is an account. The token goes in the body, never the URL. */
  previewInvitation(token: string): Promise<InvitationPreview> {
    return this.anonymous('/v1/invitations/preview', { token });
  }

  async register(registration: Registration): Promise<void> {
    await this.anonymous('/v1/invitations/register', registration);
  }
}

const libraryPath = (library: string) => `/v1/libraries/${encodeURIComponent(library)}`;
