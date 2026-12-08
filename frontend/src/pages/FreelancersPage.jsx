import { Link } from 'react-router';
import { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import SearchField from '../components/SearchField.jsx';
import Table, { LinkRow, Status } from '../components/Table.jsx';
import Tabs from '../components/Tabs.jsx';
import usePaged from '../usePaged.js';

const statuses = [
  { id: 'all', label: 'Alle', empty: 'Ingen freelancere' },
  { id: 'active', label: 'Aktive', empty: 'Ingen aktive freelancere' },
  { id: 'inactive', label: 'Deaktiverede', empty: 'Ingen deaktiverede freelancere' },
];

export default function FreelancersPage() {
  const freelancers = usePaged('/api/freelancers', [
    ['status', 'status'],
    ['soeg', 'q'],
  ]);
  const { items: list, error } = freelancers;
  const status = statuses.find((s) => s.id === freelancers.filter('status')) ?? statuses[0];
  const q = freelancers.filter('soeg');
  const pager = (
    <Pager label="Freelancere" page={freelancers.page} size={freelancers.size} total={freelancers.total} onPage={freelancers.setPage} />
  );

  return (
    <>
      <PageHead title="Freelancere" />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>

      <div className="flex flex-col gap-5">
        <p className="text-muted normal-case">
          Freelancere oprettes under et setup på{' '}
          <Link to="/artister" className={textLink}>
            Artister →
          </Link>
        </p>
        <Tabs label="Status" value={status.id} onChange={(id) => freelancers.setFilter('status', id === 'all' ? '' : id)} tabs={statuses} />
        <SearchField
          label="Søg"
          placeholder="Navn, mail eller telefon"
          value={q}
          onChange={(value) => freelancers.setFilter('soeg', value)}
          className="max-w-md"
        />
        {list === null && !error && <p className="text-muted normal-case">Henter freelancere …</p>}
        {list?.length === 0 && (
          <EmptyState>
            {q ? `${status.empty} matcher "${q}".` : status.id === 'all' ? 'Der er ingen freelancere endnu.' : `${status.empty}.`}
          </EmptyState>
        )}
        {list?.length > 0 && (
          <div className="flex flex-col gap-2">
            {pager}
            <Table label="Freelancere" headers={['Navn', 'Mail', 'Telefon', 'Setups', 'Status']} framed>
              {list.map((f) => (
                <LinkRow key={f.id} to={`/freelancere/${f.id}`} className="normal-case">
                  <td className="font-medium whitespace-nowrap">
                    <Link to={`/freelancere/${f.id}`}>{f.name}</Link>
                  </td>
                  {/* Navnet og setups er det, man leder efter; kontakten er opslag og står dæmpet. */}
                  <td className="text-muted">{f.email}</td>
                  <td className="whitespace-nowrap text-muted">{f.phone}</td>
                  <td>
                    <div className="max-w-md truncate">{f.setups.map((s) => s.systemoneName).join(', ')}</div>
                  </td>
                  {/* Kun en deaktiveret freelancer markeres; "Aktiv" på hver række siger ikke noget. */}
                  <td>{!f.isActive && <Status active={false} />}</td>
                </LinkRow>
              ))}
            </Table>
            {freelancers.total > freelancers.size && pager}
          </div>
        )}
      </div>
    </>
  );
}
