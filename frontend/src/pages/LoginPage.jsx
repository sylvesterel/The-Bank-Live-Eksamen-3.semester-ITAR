import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import useMe from '../auth/useMe.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Logo from '../components/Logo.jsx';
import Tabs from '../components/Tabs.jsx';
import FreelancerLogin from './FreelancerLogin.jsx';

const tabs = [
  { id: 'employee', label: 'Medarbejder' },
  { id: 'freelancer', label: 'Freelancer' },
];

// Indtil Entra ID er sat op, erstatter mailformularen Microsoft-redirect lokalt.
// Flaget styrer kun UI; backend afviser dev-login uden for udvikling.
const devLoginAvailable = import.meta.env.DEV;

function EmployeeLogin({ onLoggedIn }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDevForm, setShowDevForm] = useState(false);

  async function devLogin(event) {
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
    <div className="flex flex-col gap-6">
      <p className="max-w-[34ch] leading-relaxed">Brug den samme konto som til Outlook og Teams.</p>
      <Button
        disabled={!devLoginAvailable}
        aria-expanded={devLoginAvailable ? showDevForm : undefined}
        onClick={() => setShowDevForm(true)}
        className="w-full py-5 text-sm"
      >
        Log ind med Microsoft
        {!devLoginAvailable && <span className="text-[11px]">Kommer snart</span>}
      </Button>

      {showDevForm && (
        <form onSubmit={devLogin} className="flex flex-col gap-5 border-t border-soft pt-6">
          <h2 className="text-[11px] text-muted">Lokal udvikling: skriv din arbejdsmail</h2>
          <Field label="Mail" name="email" type="email" autoComplete="email" autoFocus required />
          <Button type="submit" disabled={busy}>
            Log ind <span aria-hidden="true">→</span>
          </Button>
          <ErrorText>{error}</ErrorText>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  const [tab, setTab] = useState('employee');
  const { reload } = useMe();
  const navigate = useNavigate();

  async function onLoggedIn(to) {
    await reload();
    navigate(to, { replace: true });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.3fr_1fr]">
      <section className="flex min-h-[40vh] flex-col justify-between gap-10 overflow-hidden bg-ink p-10 text-paper">
        <div className="flex justify-between gap-4">
          <span>The Bank™ — Intern adgang</span>
          <span className="text-[11px] opacity-80">[•] [•] [•]</span>
        </div>
        <Logo className="-ml-10 w-[min(100%,640px)]" />
        <span className="text-[11px] opacity-80">/00 — Medarbejdere &amp; freelancere</span>
      </section>

      <main className="flex w-full max-w-[460px] flex-col justify-center gap-8 justify-self-center p-10">
        <div>
          <p className="text-[11px] text-muted">/01 Log ind</p>
          <h1 className="mt-3 font-display text-5xl leading-[.9] font-semibold tracking-[-.03em] normal-case">
            Godmorgen.
          </h1>
        </div>

        <Tabs label="Log ind som" tabs={tabs} value={tab} onChange={setTab} />

        {tab === 'employee' ? (
          <EmployeeLogin onLoggedIn={onLoggedIn} />
        ) : (
          <FreelancerLogin onLoggedIn={onLoggedIn} />
        )}
      </main>
    </div>
  );
}
