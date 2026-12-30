import { Button, TextField } from '@mimir/ui';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n.ts';
import { isNative, type Storage } from '../../platform/index.ts';
import { Check, Password } from './fields.tsx';
import { useAction } from './useAction.ts';

interface Props {
  storage: Storage;
  /** Filled in when signing in again to a server already in the list. */
  address?: string;
  username?: string;
  onDone: () => void;
}

export function SignInForm({ storage, address: known, username: who = '', onDone }: Props) {
  // The browser only talks to the server that served the app.
  const [address, setAddress] = useState(known ?? (isNative ? '' : location.origin));
  const [username, setUsername] = useState(who);
  const [password, setPassword] = useState('');
  const [device, setDevice] = useState(isNative ? t.deviceAndroid : t.deviceWeb);
  const [keepNotes, setKeepNotes] = useState(storage.sync.snapshot().servers.length === 0);
  const { message, busy, run } = useAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await storage.sync.connect({
        address,
        username: username.trim(),
        password,
        deviceName: device.trim() || t.deviceWeb,
        keepNotes,
      });
      onDone();
      return '';
    });
  };

  return (
    <form onSubmit={submit}>
      <p className="count">{isNative ? t.serverHint : t.serverHintWeb}</p>
      {isNative && <TextField label={t.address} value={address} onChange={setAddress} maxLength={200} />}
      <TextField label={t.username} value={username} onChange={setUsername} maxLength={64} />
      <Password value={password} onChange={setPassword} />
      <TextField label={t.deviceName} value={device} onChange={setDevice} maxLength={80} />
      <Check label={t.keepNotes} checked={keepNotes} onChange={setKeepNotes} />
      <p className="count">{t.keepNotesHint}</p>
      <div className="toolbar">
        <Button
          kind="outline"
          disabled={busy || !address.trim()}
          onClick={() =>
            void run(async () => {
              await storage.sync.test(address);
              return t.serverFound;
            })
          }
        >
          {t.testServer}
        </Button>
        <Button
          disabled={busy || !address.trim() || !username.trim() || !password}
          onClick={(e) => e.currentTarget.form?.requestSubmit()}
        >
          {t.signIn}
        </Button>
      </div>
      <p role="status">{message}</p>
    </form>
  );
}
