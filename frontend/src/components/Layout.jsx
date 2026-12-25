import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useOutletContext } from 'react-router';
import useLogout from '../auth/useLogout.js';
import useList from '../useList.js';
import { roundName } from '../useMode.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Logo from './Logo.jsx';

// Grupperet efter hvad man kommer for: dagens arbejde (runden fører videre til bemandingen), opslag i data, og administration (kun admins, derfor sidst,
// så numrene er de samme for alle).
const groups = [
  {
    label: 'Arbejde',
    items: [
      { to: '/', label: 'Overblik' },
      { to: '/opgaver', label: 'Opgaver', counter: true },
      { to: '/runde', label: roundName },
      { to: '/bemanding', label: 'Bemanding' },
    ],
  },
  {
    label: 'Data',
    items: [
      { to: '/shows', label: 'Shows' },
      { to: '/artister', label: 'Artister' },
      { to: '/freelancere', label: 'Freelancere' },
    ],
  },
  {
    label: 'Administration',
    role: 'admin',
    items: [
      { to: '/medarbejdere', label: 'Medarbejdere' },
      { to: '/indstillinger', label: 'Indstillinger' },
    ],
  },
];

const menu = groups.flatMap((g) => g.items);

const num = (i) => `/${String(i + 1).padStart(2, '0')}`;

const matches = (item, pathname) =>
  item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`);

export function menuNum(pathname) {
  const i = menu.findIndex((item) => matches(item, pathname));
  return i === -1 ? '' : num(i);
}

// Driften og mine åbne opgaver, hentet igen ved hver navigation, så menuen følger med, når en opgave løses, eller
// driften skifter i Indstillinger.
function useMenuData() {
  const { pathname } = useLocation();
  const { list: settings, load: loadSettings } = useList('/api/settings');
  const automatic = Boolean(settings?.automatic);
  const { list: tasks, load: loadTasks } = useList('/api/tasks', { poll: automatic });
  useEffect(() => {
    loadSettings();
    loadTasks();
  }, [pathname, loadSettings, loadTasks]);
  return { automatic, tasks: tasks?.filter((t) => t.mine) ?? [] };
}

// Kun en overskredet opgave kræver handling nu og får derfor alert-farven.
function Counter({ tasks }) {
  if (tasks.length === 0) return null;
  const overdue = tasks.some((t) => t.overdue);
  return (
    <span className={`ml-auto px-1.5 text-label ${overdue ? 'bg-alert text-ink' : ''}`}>
      {tasks.length}
      <span className="sr-only"> {tasks.length === 1 ? 'åben opgave' : 'åbne opgaver'}{overdue && ', overskredet'}</span>
    </span>
  );
}

export default function Layout() {
  const me = useOutletContext();
  const { logout, error } = useLogout();
  const { automatic, tasks } = useMenuData();

  return (
    // bg-ink på rammen, så sidebarens sorte flade fortsætter under den sticky sidebar på lange sider.
    // Under lg er menuen vandrette rækker, så indholdet starter øverst på skærmen. Den ombrydes frem for at rulle, så
    // ingen menupunkter gemmer sig uden for kanten.
    <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] bg-ink lg:grid-cols-[248px_1fr] lg:grid-rows-none">
      <aside className="flex flex-wrap items-center gap-x-4 gap-y-3 bg-ink px-5 py-4 text-paper lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-11 lg:px-6 lg:py-7">
        <Logo className="-ml-5 w-40 lg:-ml-6 lg:w-60" />

        <nav aria-label="Hovedmenu" className="order-last flex w-full flex-wrap lg:order-none lg:flex-col lg:flex-nowrap lg:gap-7">
          {groups
            .filter((group) => !group.role || group.role === me.role)
            .map((group) => (
              <section key={group.label} aria-labelledby={`menu-${group.label}`} className="flex flex-wrap lg:flex-col">
                <h2 id={`menu-${group.label}`} className="sr-only pb-2 text-label text-paper/60 lg:not-sr-only">
                  {group.label}
                </h2>
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    // Kun forsiden kræver eksakt match; ellers er Artister ikke markeret på /artister/:id.
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 whitespace-nowrap lg:-mx-2 lg:border-b lg:border-paper/15 lg:px-2 lg:py-2.5 ${isActive ? 'bg-mint font-medium text-ink' : 'hover:bg-paper/10'}`
                    }
                  >
                    <span className="hidden w-7 text-label opacity-60 lg:inline">{num(menu.indexOf(item))}</span>
                    {typeof item.label === 'function' ? item.label(automatic) : item.label}
                    {item.counter && <Counter tasks={tasks} />}
                  </NavLink>
                ))}
              </section>
            ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 lg:mt-auto lg:ml-0 lg:flex-col lg:items-stretch lg:gap-2.5 lg:border-t lg:border-paper/15 lg:pt-5">
          <span className="hidden text-label text-paper/60 lg:inline">Logget ind som</span>
          <span className="hidden sm:inline">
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
