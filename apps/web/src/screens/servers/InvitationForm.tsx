/** Accepting or declining an invitation, with an account that exists or one it allows to create. */
import type { InvitationPreview } from '@mimir/protocol';
import { ApiError, isUnencrypted } from '@mimir/sync-client';
import { Button, TextField } from '@mimir/ui';
import { useState } from 'react';
import { t } from '../../i18n.ts';
import { isNative, type Storage } from '../../platform/index.ts';
import { Password, PlainWarning } from './fields.tsx';
import { useAction } from './useAction.ts';

export function InvitationForm({ storage }: { storage: Storage }) {
  const [address, setAddress] = useState(isNative ? '' : location.origin);
  const [token, setToken] = useState('');
  const [offer, setOffer] = useState<InvitationPreview | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { message, busy, run } = useAction();
  const { sync } = storage;
  const [acceptedFor, setAcceptedFor] = useState('');
  const plain = isUnencrypted(address);
  const acceptedPlain = acceptedFor === address;
  // The invitation code is a secret too.
  const allowed = !plain || acceptedPlain;

  /** Signs in first; the server of an invitation does not receive notes unless chosen later. */
  const signedIn = async () => {
    const server = await sync.connect({
      address,
      username: username.trim(),
      password,
      deviceName: isNative ? t.deviceAndroid : t.deviceWeb,
      keepNotes: false,
      acceptedPlain,
    });
    return sync.clientFor(server);
  };
  const filled = allowed && username.trim() && password;

  return (
    <div>
      {isNative && (
        <TextField
          label={t.address}
          value={address}
          onChange={(v) => {
            setAddress(v);
            setOffer(null);
          }}
          maxLength={200}
        />
      )}
      <TextField
        label={t.invitationCode}
        value={token}
        onChange={(v) => {
          setToken(v);
          setOffer(null);
        }}
        maxLength={200}
      />
      {plain && <PlainWarning accepted={acceptedPlain} onChange={(v) => setAcceptedFor(v ? address : '')} />}
      {!offer ? (
        <Button
          disabled={busy || !address.trim() || !token.trim() || !allowed}
          onClick={() =>
            void run(async () => {
              const info = await sync.test(address);
              if (!info.capabilities?.includes('invitations')) throw new ApiError(400, 'invite-not-found');
              setOffer(await sync.anonymous(address, acceptedPlain).previewInvitation(token.trim()));
              return '';
            })
          }
        >
          {t.checkInvitation}
        </Button>
      ) : (
        <>
          <p>{t.invitationFor(offer.libraryName, t.roles[offer.role])}</p>
          <p className="count">{t.invitationAccessOnly}</p>
          <TextField label={t.username} value={username} onChange={setUsername} maxLength={64} />
          <Password value={password} onChange={setPassword} />
          <div className="toolbar">
            <Button
              kind="ghost"
              disabled={busy || !filled}
              onClick={() =>
                void run(async () => {
                  await (await signedIn()).declineInvitation(token.trim());
                  setOffer(null);
                  return t.declined;
                })
              }
            >
              {t.decline}
            </Button>
            <Button
              disabled={busy || !filled}
              onClick={() =>
                void run(async () => {
                  const library = await (await signedIn()).acceptInvitation(token.trim());
                  setOffer(null);
                  return t.accepted(library.name);
                })
              }
            >
              {t.accept}
            </Button>
            {offer.allowsNewAccount && (
              <Button
                kind="outline"
                disabled={busy || !filled}
                onClick={() =>
                  void run(async () => {
                    await sync
                      .anonymous(address, acceptedPlain)
                      .register({ token: token.trim(), username: username.trim(), password });
                    await signedIn();
                    setOffer(null);
                    return t.accepted(offer.libraryName);
                  })
                }
              >
                {t.createAccount}
              </Button>
            )}
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
