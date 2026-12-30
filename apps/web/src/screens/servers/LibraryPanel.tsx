/** One library of a server: its books, members and invitations. The server enforces every rule. */
import type { ServerSource } from '@mimir/database';
import {
  INVITATION_DEFAULT_DAYS,
  INVITATION_MAX_DAYS,
  INVITATION_MAX_USES,
  type Invitation,
  type Library,
  type LibraryEntry,
  MANAGEABLE_ROLES,
  type Me,
  type Member,
  type NewInvitation,
  type Role,
} from '@mimir/protocol';
import { Button, TextField } from '@mimir/ui';
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../i18n.ts';
import { importFiles } from '../../importer.ts';
import type { Storage } from '../../platform/index.ts';
import { Check, ConfirmButton } from './fields.tsx';
import { useAction } from './useAction.ts';

interface Props {
  storage: Storage;
  server: ServerSource;
  library: Library;
  onLeft: () => void;
}

const clamp = (text: string, max: number) => Math.min(max, Math.max(1, Math.trunc(Number(text)) || 1));
const day = (time: number) => new Date(time).toLocaleDateString('pt-BR');

export function LibraryPanel({ storage, server, library, onLeft }: Props) {
  const api = storage.sync.clientFor(server);
  const can = (permission: Library['permissions'][number]) => library.permissions.includes(permission);
  const manageable = MANAGEABLE_ROLES[library.role];
  const [books, setBooks] = useState<LibraryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [token, setToken] = useState('');
  const [role, setRole] = useState<NewInvitation['role']>('READER');
  const [days, setDays] = useState(String(INVITATION_DEFAULT_DAYS));
  const [uses, setUses] = useState('1');
  const [newAccount, setNewAccount] = useState(false);
  const { message, busy, run } = useAction();

  const load = useCallback(async () => {
    const client = storage.sync.clientFor(server);
    const allowed = (p: Library['permissions'][number]) => library.permissions.includes(p);
    setMe(await client.me());
    setBooks(await client.entries(library.id));
    setLoaded(true);
    if (allowed('members.manage')) setMembers(await client.members(library.id));
    if (allowed('invitations.manage')) setInvitations(await client.invitations(library.id));
  }, [storage, server, library]);
  const refresh = () =>
    run(async () => {
      await load();
      return '';
    });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `run` is new on each render; only the library matters.
  useEffect(() => {
    void refresh();
  }, [load]);

  /** An action followed by a fresh reading of the server. */
  const change = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      await load();
      return '';
    });

  const add = (entry: LibraryEntry) =>
    run(async () => {
      const blob = await api.entryFile(library.id, entry.id);
      const file = new File([blob], `${entry.title}.epub`);
      const [result] = await importFiles(storage, [file], () => {}, {
        sourceId: server.id,
        libraryId: library.id,
        remoteId: entry.id,
      });
      void storage.sync.now();
      return result ? `${entry.title}: ${result.message}` : '';
    });

  return (
    <div>
      <p role="status">{message}</p>
      {loaded && books.length === 0 && <p className="count">{t.emptyLibrary}</p>}
      <ul className="list">
        {books.map((b) => (
          <li key={b.id}>
            <span>
              {b.title}
              <small>
                {b.available
                  ? [b.folder, `${(b.sizeBytes / 2 ** 20).toFixed(1)} MB`].filter(Boolean).join(' · ')
                  : t.unavailableBook}
              </small>
            </span>
            {can('book.download') && b.available && (
              <Button
                kind="ghost"
                icon="download"
                disabled={busy}
                aria-label={t.addServerBook(b.title)}
                onClick={() => void add(b)}
              >
                {t.add}
              </Button>
            )}
          </li>
        ))}
      </ul>

      {can('members.manage') && (
        <>
          <h4>{t.members}</h4>
          <ul className="list">
            {members.map((m) => (
              <li key={m.userId}>
                <span>
                  {m.username}
                  {!manageable.includes(m.role) && <small>{t.roles[m.role]}</small>}
                </span>
                {manageable.includes(m.role) && m.userId !== me?.userId && (
                  <span className="toolbar">
                    <select
                      aria-label={t.roleOf(m.username)}
                      value={m.role}
                      onChange={(e) => void change(() => api.setRole(library.id, m.userId, e.target.value as Role))}
                    >
                      {manageable.map((r) => (
                        <option key={r} value={r}>
                          {t.roles[r]}
                        </option>
                      ))}
                    </select>
                    <ConfirmButton
                      label={t.removeMember}
                      name={t.removeMemberOf(m.username)}
                      onConfirm={() => void change(() => api.removeMember(library.id, m.userId))}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {can('invitations.manage') && (
        <>
          <h4>{t.invitations}</h4>
          <p className="count">{t.invitationAccessOnly}</p>
          <div className="field">
            <label htmlFor="invitation-role">{t.invitationRole}</label>
            <select id="invitation-role" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
              {manageable
                .filter((r) => r !== 'OWNER')
                .map((r) => (
                  <option key={r} value={r}>
                    {t.roles[r]}
                  </option>
                ))}
            </select>
          </div>
          <TextField label={t.invitationDays} value={days} onChange={setDays} maxLength={2} />
          <TextField label={t.invitationUses} value={uses} onChange={setUses} maxLength={3} />
          {me?.serverAdmin && <Check label={t.newAccount} checked={newAccount} onChange={setNewAccount} />}
          <Button
            disabled={busy}
            onClick={() =>
              void change(async () => {
                const created = await api.invite(library.id, {
                  role,
                  expiresInDays: clamp(days, INVITATION_MAX_DAYS),
                  maxUses: clamp(uses, INVITATION_MAX_USES),
                  allowsNewAccount: newAccount,
                });
                setToken(created.token);
              })
            }
          >
            {t.createInvitation}
          </Button>
          {token && (
            <>
              <p>{t.invitationCreated}</p>
              <p className="code">
                <code>{token}</code>
              </p>
            </>
          )}
          <ul className="list">
            {invitations.map((i) => (
              <li key={i.id}>
                <span>
                  {t.invitationLine(t.roles[i.role], day(i.expiresAt))}
                  <small>{i.revokedAt ? t.invitationRevoked : t.invitationUsed(i.uses, i.maxUses)}</small>
                </span>
                {!i.revokedAt && (
                  <ConfirmButton
                    label={t.revoke}
                    onConfirm={() => void change(() => api.revokeInvitation(library.id, i.id))}
                  />
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {library.role !== 'OWNER' && (
        <ConfirmButton
          label={t.leaveLibrary}
          onConfirm={() =>
            void run(async () => {
              await api.leave(library.id);
              onLeft();
              return '';
            })
          }
        />
      )}
    </div>
  );
}
