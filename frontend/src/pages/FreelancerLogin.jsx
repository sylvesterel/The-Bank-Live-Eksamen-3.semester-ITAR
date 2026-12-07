import { useState } from 'react';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';

export default function FreelancerLogin({ onLoggedIn }) {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('email');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(request) {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await request();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const requestCode = () => api('/api/auth/freelancer/code', { method: 'POST', body: { email } });

  function sendCode(event) {
    event.preventDefault();
    send(async () => {
      await requestCode();
      setStep('code');
    });
  }

  function resend() {
    send(async () => {
      await requestCode();
      setInfo('Ny kode sendt.');
    });
  }

  function verify(event) {
    event.preventDefault();
    const { code } = Object.fromEntries(new FormData(event.currentTarget));
    send(async () => {
      await api('/api/auth/freelancer/verify', { method: 'POST', body: { email, code } });
      await onLoggedIn('/mine-shows');
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* key: to forskellige formularer, så kodefeltet aldrig arver mailfeltets værdi fra det samme input. */}
      {step === 'email' ? (
        <form key="email" onSubmit={sendCode} className="flex flex-col gap-6">
          <p className="max-w-[34ch] leading-relaxed">Ingen kode at huske. Vi sender en engangskode til din mail.</p>
          <Field
            label="Din e-mail"
            type="email"
            autoComplete="email"
            placeholder="navn@mail.dk"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" disabled={busy} className="w-full py-5 text-sm">
            Send kode <span aria-hidden="true">→</span>
          </Button>
        </form>
      ) : (
        <form key="code" onSubmit={verify} className="flex flex-col gap-6">
          {/* Serveren afslører ikke, om mailen findes, så teksten må heller ikke. */}
          <p className="max-w-[34ch] leading-relaxed">
            Hvis <span className="normal-case">{email}</span> er på listen, har vi sendt en kode.
          </p>
          <Field
            label="Kode"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
          />
          <Button type="submit" disabled={busy} className="w-full py-5 text-sm">
            Log ind <span aria-hidden="true">→</span>
          </Button>
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="cursor-pointer self-start uppercase underline underline-offset-3"
          >
            Send ny kode
          </button>
          <ul className="flex flex-col gap-2 border-t border-soft pt-4 text-label text-muted">
            <li>[•] Se i mailen, hvor længe koden virker</li>
          </ul>
        </form>
      )}

      <ErrorText>{error}</ErrorText>
      <p role="status" className="text-muted empty:hidden">
        {info}
      </p>

      <p className="text-label text-muted">Ikke på listen? Kontakt din produktionsansvarlige</p>
    </div>
  );
}
