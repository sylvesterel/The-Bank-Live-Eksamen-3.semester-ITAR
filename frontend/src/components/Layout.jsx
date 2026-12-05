import { NavLink, Outlet, useOutletContext } from 'react-router';
import useLogout from '../auth/useLogout.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Logo from './Logo.jsx';

const menu = [
  { to: '/', label: 'Overblik' },
  { to: '/runde', label: 'Ugens runde' },
  { to: '/artister', label: 'Artister' },
  { to: '/freelancere', label: 'Freelancere' },
  { to: '/shows', label: 'Shows' },
  { to: '/opgaver', label: 'Opgaver' },
  { to: '/medarbejdere', label: 'Medarbejdere', role: 'admin' },
  { to: '/indstillinger', label: 'Indstillinger', role: 'admin' },
];

const num = (i) => `/${String(i + 1).padStart(2, '0')}`;

const matches = (item, pathname) =>
  item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`);

export function menuNum(pathname) {
  const i = menu.findIndex((item) => matches(item, pathname));
  return i === -1 ? '' : num(i);
}

export default function Layout() {
  const me = useOutletContext();
  const { logout, error } = useLogout();

  const items = menu.filter((item) => !item.role || item.role === me.role);

  return (
    <div className="grid min-h-screen lg:grid-cols-[248px_1fr]">
      <aside className="flex flex-col gap-11 bg-ink px-6 py-7 text-paper lg:sticky lg:top-0 lg:h-screen">
        <Logo className="-ml-6 w-60" />

        <nav aria-label="Hovedmenu" className="flex flex-col">
          {items.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              // Kun forsiden kræver eksakt match; ellers er Artister ikke markeret på /artister/:id.
              end={item.to === '/'}
              className={({ isActive }) =>
                `-mx-2 flex items-center gap-3 border-b border-paper/15 px-2 py-3 ${isActive ? 'bg-mint font-medium text-ink' : 'hover:bg-paper/10'}`
              }
            >
              <span className="w-7 text-label opacity-60">{num(i)}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-paper/15 pt-5">
          <span className="text-label text-paper/60">Logget ind som</span>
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
