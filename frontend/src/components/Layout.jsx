import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useOutletContext } from 'react-router';
import { api } from '../api.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Logo from './Logo.jsx';

const menu = [
  { to: '/', label: 'Overblik' },
  { to: '/freelancere', label: 'Freelancere' },
  { to: '/medarbejdere', label: 'Medarbejdere', role: 'admin' },
];

export default function Layout() {
  const me = useOutletContext();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      // 401 betyder, at sessionen allerede er væk; alt andet skal brugeren se.
      if (err.status !== 401) return setError(err.message);
    }
    navigate('/login', { replace: true });
  }

  const items = menu.filter((item) => !item.role || item.role === me.role);

  return (
    <div className="grid min-h-screen lg:grid-cols-[248px_1fr]">
      <aside className="flex flex-col gap-11 bg-ink px-6 py-7 text-paper lg:sticky lg:top-0 lg:h-screen">
        <Logo className="-ml-6 w-48" />

        <nav aria-label="Hovedmenu" className="flex flex-col">
          {items.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                `-mx-2 flex items-center gap-3 border-b border-paper/15 px-2 py-3 ${isActive ? 'bg-mint font-medium text-ink' : 'hover:bg-paper/10'}`
              }
            >
              <span className="w-7 text-[11px] opacity-60">/{String(i + 1).padStart(2, '0')}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-paper/15 pt-5">
          <span className="text-[11px] text-paper/60">Logget ind som</span>
          <span>
            {me.name}
            {me.roleName && ` — ${me.roleName}`}
          </span>
          <Button variant="ghost" onClick={logout}>
            Log ud <span aria-hidden="true">→</span>
          </Button>
          <ErrorText>{error}</ErrorText>
        </div>
      </aside>

      <main className="flex min-w-0 flex-col gap-9 bg-canvas px-5 pt-5 pb-20 lg:px-12">
        <Outlet context={me} />
      </main>
    </div>
  );
}
