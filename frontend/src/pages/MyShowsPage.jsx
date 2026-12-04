import { useOutletContext } from 'react-router';
import useLogout from '../auth/useLogout.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Logo from '../components/Logo.jsx';
import PageHead from '../components/PageHead.jsx';

export default function MyShowsPage() {
  const me = useOutletContext();
  const { logout, error } = useLogout();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-ink px-5 py-4 text-paper lg:px-12">
        <Logo className="-ml-5 text-[30px] lg:-ml-12" />
        <div className="flex items-center gap-4">
          <span>{me.name}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Log ud <span aria-hidden="true">→</span>
          </Button>
        </div>
      </header>

      <main className="flex flex-col gap-9 px-5 pt-5 pb-20 lg:px-12">
        <ErrorText>{error}</ErrorText>
        <PageHead title="Mine shows" num="/01" />
        <EmptyState>Du har ingen shows endnu. Når du bliver booket, kan du se dem her.</EmptyState>
      </main>
    </div>
  );
}
