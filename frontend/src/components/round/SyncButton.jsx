import { useState } from 'react';
import { api } from '../../api.js';
import { useRun } from '../../useList.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';

// Normalt kommer ændringerne af sig selv; knappen er til den, der ikke vil vente, eller når en melding er gået tabt.
export default function SyncButton({ onDone }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const { run, error } = useRun(onDone);

  async function sync() {
    setBusy(true);
    setNotice('');
    let result;
    const ok = await run(async () => {
      result = await api('/api/systemone/sync', { method: 'POST' });
    });
    setBusy(false);
    if (ok) setNotice(result.upToDate ? 'Back Office er ajour med SystemOne.' : 'Ændringerne er hentet fra SystemOne.');
  }

  return (
    <>
      <Button variant="ghost" disabled={busy} onClick={sync}>
        {busy ? 'Henter fra SystemOne …' : 'Hent fra SystemOne nu'}
      </Button>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
    </>
  );
}
