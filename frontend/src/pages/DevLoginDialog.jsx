import { useId, useState } from 'react';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';

// Lokal erstatning for Microsoft-redirect, indtil Entra ID er sat op.
// Backend afviser dev-login uden for udvikling; denne dialog er kun UI.
export default function DevLoginDialog({ ref, onLoggedIn }) {
  const titleId = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const { email } = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      await api('/api/auth/dev-login', { method: 'POST', body: { email } });
      await onLoggedIn('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      closedby="any"
      onClose={() => setError('')}
      className="m-auto w-[min(92vw,420px)] border border-ink bg-paper p-8 text-ink backdrop:bg-ink/70"
    >
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div>
          <p className="text-[11px] text-muted">Lokal udvikling</p>
          <h2 id={titleId} className="mt-2 font-display text-3xl leading-none font-semibold tracking-[-.03em] normal-case">
            Log ind med Microsoft
          </h2>
          <p className="mt-3 text-[11px] text-muted">Microsoft-login er ikke sat op endnu. Skriv din arbejdsmail.</p>
        </div>
        <Field label="Arbejdsmail" name="email" type="email" autoComplete="email" required />
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={() => ref.current.close()}>
            Annullér
          </Button>
          <Button type="submit" disabled={busy} className="flex-1">
            Log ind <span aria-hidden="true">→</span>
          </Button>
        </div>
      </form>
    </dialog>
  );
}
