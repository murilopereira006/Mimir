/** Libraries, members, entries and invitations. The server enforces all of it; the client only displays. */

export const ROLES = ['OWNER', 'ADMIN', 'EDITOR', 'READER'] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | 'catalog.view'
  | 'book.read'
  | 'book.download'
  | 'book.add'
  | 'book.edit'
  | 'book.remove'
  | 'members.manage'
  | 'invitations.manage'
  | 'library.configure';

const READER: readonly Permission[] = ['catalog.view', 'book.read', 'book.download'];
const EDITOR: readonly Permission[] = [...READER, 'book.add', 'book.edit', 'book.remove'];
const ADMIN: readonly Permission[] = [...EDITOR, 'members.manage', 'invitations.manage', 'library.configure'];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = { OWNER: ADMIN, ADMIN, EDITOR, READER };

/** The roles someone may give, change or remove. Nobody manages a role above their reach. */
export const MANAGEABLE_ROLES: Record<Role, readonly Role[]> = {
  OWNER: ['ADMIN', 'EDITOR', 'READER'],
  ADMIN: ['EDITOR', 'READER'],
  EDITOR: [],
  READER: [],
};

/** `server`: every account of this server may read. Never the default. */
export type LibraryVisibility = 'private' | 'server';
export type LibraryState = 'active' | 'archived';

export interface Library {
  id: string;
  name: string;
  description: string;
  visibility: LibraryVisibility;
  state: LibraryState;
  /** The caller's role; READER when the access comes from `server` visibility. */
  role: Role;
  permissions: Permission[];
  createdAt: number;
  updatedAt: number;
}

export interface NewLibrary {
  name: string;
  description?: string;
}

export type LibraryChanges = Partial<Pick<Library, 'name' | 'description' | 'visibility' | 'state'>>;

/**
 * An edition made available in a library. `id` is the entry, `workId`, `editionId` and `assetId` are
 * permanent on this server and survive renaming and moving the file. Across servers, only
 * `contentHash` says that two assets are the same bytes.
 */
export interface LibraryEntry {
  id: string;
  libraryId: string;
  workId: string;
  editionId: string;
  assetId: string;
  /** SHA-256 of the file, lowercase hex. */
  contentHash: string;
  format: 'epub';
  sizeBytes: number;
  title: string;
  language: string | null;
  publisher: string | null;
  folder: string;
  /** False while the file cannot be found. The entry and its identifiers are kept. */
  available: boolean;
  createdAt: number;
  updatedAt: number;
}

export type EntryChanges = Partial<Pick<LibraryEntry, 'title' | 'language' | 'publisher'>>;

export interface Member {
  userId: string;
  username: string;
  role: Role;
  joinedAt: number;
}

export const INVITATION_DEFAULT_DAYS = 7;
export const INVITATION_MAX_DAYS = 30;
export const INVITATION_MAX_USES = 100;

export interface NewInvitation {
  role: Exclude<Role, 'OWNER'>;
  expiresInDays?: number;
  maxUses?: number;
  /** Lets someone without an account create one. Server administrators only. */
  allowsNewAccount?: boolean;
}

export interface Invitation {
  id: string;
  libraryId: string;
  role: Exclude<Role, 'OWNER'>;
  expiresAt: number;
  maxUses: number;
  uses: number;
  allowsNewAccount: boolean;
  revokedAt: number | null;
  createdAt: number;
  createdBy: string;
}

/** The only time the token is ever returned: the server keeps its hash. */
export interface CreatedInvitation extends Invitation {
  token: string;
}

/** The token travels in the body, never in a URL that could be logged. */
export interface InvitationPreview {
  libraryName: string;
  role: Exclude<Role, 'OWNER'>;
  expiresAt: number;
  allowsNewAccount: boolean;
}

export interface Registration {
  token: string;
  username: string;
  password: string;
}
