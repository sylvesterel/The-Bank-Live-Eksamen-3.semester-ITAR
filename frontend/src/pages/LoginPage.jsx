import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import useMe from '../auth/useMe.js';
import Button from '../components/Button.jsx';
import Logo from '../components/Logo.jsx';
import MicrosoftLogo from '../components/MicrosoftLogo.jsx';
import Tabs from '../components/Tabs.jsx';
import DevLoginDialog from './DevLoginDialog.jsx';
import FreelancerLogin from './FreelancerLogin.jsx';

const today = new Date().toLocaleDateString('da-DK', { day: '2-digit', month: '2-digit', year: 'numeric' });

const tabs = [
  { id: 'employee', label: 'Medarbejder' },
  { id: 'freelancer', label: 'Freelancer' },
];

// Indtil Entra ID er sat op, åbner knappen lokalt en mail-dialog i stedet for Microsoft-redirect.
const devLoginAvailable = import.meta.env.DEV;

function EmployeeLogin({ onLoggedIn }) {
  const dialogRef = useRef(null);

  function openDevLogin() {
    dialogRef.current.showModal();
    dialogRef.current.querySelector('input').focus();
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[34ch] leading-relaxed">Brug den samme konto som til Outlook og Teams.</p>
      <Button
        disabled={!devLoginAvailable}
        aria-haspopup={devLoginAvailable ? 'dialog' : undefined}
        onClick={openDevLogin}
        size="lg"
        className="group w-full"
      >
        <span className="flex items-center gap-[18px]">
          <MicrosoftLogo className="size-[22px]" />
          Log ind med Microsoft
        </span>
        {devLoginAvailable ? (
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1.5">→</span>
        ) : (
          <span className="text-label">Kommer snart</span>
        )}
      </Button>
      {devLoginAvailable && <DevLoginDialog ref={dialogRef} onLoggedIn={onLoggedIn} />}
    </div>
  );
}

export default function LoginPage() {
  const { state } = useLocation();
  // Et udløbet svar-link sender hertil med freelancer-fanen valgt (003 FR-028)
  const [tab, setTab] = useState(state?.tab ?? 'employee');
  const { reload } = useMe();
  const navigate = useNavigate();
  // Siden, der krævede login. Hører den til den anden slags bruger, sender RequireUser videre til brugerens forside.
  const from = state?.from;

  async function onLoggedIn(to) {
    await reload();
    navigate(from ?? to, { replace: true });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.3fr_1fr]">
      {/* På telefonen er billedet kun en top, så log-ind står synligt uden at rulle; freelanceren kommer fra en mail */}
      <section className="relative flex flex-col justify-between gap-10 overflow-hidden bg-ink p-10 text-paper motion-reduce:bg-[url(/media/login-poster.jpg)] motion-reduce:bg-cover motion-reduce:bg-center">
        <video
          src="/media/login.mp4"
          poster="/media/login-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover opacity-55 contrast-110 grayscale motion-reduce:hidden"
        />
        <div className="relative flex justify-between gap-4">
          <span>The Bank™ — Intern adgang</span>
          <span className="text-label opacity-80">[•] [•] [•]</span>
        </div>
        <div className="relative">
          <p className="mb-5 text-label opacity-80">Iiiinternal since forever</p>
          <Logo className="-ml-10 w-[calc(100%+2.5rem)] lg:w-[min(54vw,calc(100%+2.5rem))]" />
        </div>
        <footer className="relative hidden items-center justify-between gap-4 text-label opacity-80 lg:flex">
          <span>/00 — Medarbejdere &amp; freelancere</span>
          <span>[ {today} ]</span>
        </footer>
      </section>

      <main className="flex w-full max-w-[460px] flex-col justify-center gap-8 justify-self-center p-10">
        <div>
          <p className="text-label text-muted">/01 Log ind</p>
          <h1 className="mt-3 font-display text-5xl leading-[.9] font-semibold tracking-display normal-case">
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
