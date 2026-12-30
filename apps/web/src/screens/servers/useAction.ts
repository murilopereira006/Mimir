import { useState } from 'react';
import { t } from '../../i18n.ts';
import { connectError } from '../../sync/controller.ts';

/** One request at a time, with its outcome or its failure as a sentence. */
export function useAction() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<string | undefined>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage((await work()) ?? '');
    } catch (error) {
      console.warn('The server did not accept the request', error);
      setMessage(t.connectErrors[connectError(error)]);
    } finally {
      setBusy(false);
    }
  };
  return { message, busy, run };
}
