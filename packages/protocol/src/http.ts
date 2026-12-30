/** Accounts, server description and errors. Times are milliseconds since the epoch. */

/** Additive features a server offers. A client ignores names it does not know. */
export type ServerCapability = 'sync' | 'blobs' | 'libraries' | 'invitations';

/** GET /v1/server, without authentication. */
export interface ServerInfo {
  name: 'mimir';
  /** Sync wire version. Changes only when an older client can no longer talk to the server. */
  protocol: number;
  /** Permanent identity of this server: the sourceId of its content. Absent on older servers. */
  serverId?: string;
  capabilities?: ServerCapability[];
}

export interface Login {
  accessToken: string;
  /** Absent in the browser on the server's own origin, where it travels in an HttpOnly cookie. */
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

/** GET /v1/me */
export interface Me {
  userId: string;
  username: string;
  /** May create libraries and invitations that create accounts. It grants no access to libraries. */
  serverAdmin: boolean;
}

export type ErrorCode =
  | 'unauthorized'
  | 'signed-out'
  | 'bad-credentials'
  | 'too-many-attempts'
  | 'forbidden'
  | 'not-found'
  | 'invalid'
  | 'weak-password'
  | 'username-taken'
  | 'already-member'
  | 'owner-required'
  | 'invite-not-found'
  | 'invite-expired'
  | 'invite-revoked'
  | 'invite-used-up'
  | 'file-changed'
  | 'too-large'
  | 'hash-mismatch'
  | 'files-unavailable'
  | 'internal';

export interface ErrorBody {
  error: ErrorCode;
}
