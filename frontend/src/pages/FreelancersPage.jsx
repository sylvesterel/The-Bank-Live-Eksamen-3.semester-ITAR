import { Link } from 'react-router';
import { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Table, { LinkRow, Status } from '../components/Table.jsx';
import useList from '../useList.js';

export default function FreelancersPage() {
  const { list, error } = useList('/api/freelancers');

  return (
    <>
      <PageHead title="Freelancere" />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>

      <div className="flex flex-col gap-2">
        <p className="text-muted normal-case">
          Freelancere oprettes under et setup på{' '}
          <Link to="/artister" className={textLink}>
            Artister →
          </Link>
        </p>
        {list === null && !error && <p className="text-muted normal-case">Henter freelancere …</p>}
        {list?.length === 0 && <EmptyState>Der er ingen freelancere endnu.</EmptyState>}
        {list?.length > 0 && (
          <Table label="Freelancere" headers={['Navn', 'Mail', 'Telefon', 'Setups', 'Status']} framed>
            {list.map((f) => (
              <LinkRow key={f.id} to={`/freelancere/${f.id}`} className="normal-case">
                <td className="font-medium whitespace-nowrap">
                  <Link to={`/freelancere/${f.id}`}>{f.name}</Link>
                </td>
                <td>{f.email}</td>
                <td className="whitespace-nowrap">{f.phone}</td>
                <td>
                  <div className="max-w-md truncate">{f.setups.map((s) => s.systemoneName).join(', ')}</div>
                </td>
                <td>
                  <Status active={f.isActive} />
                </td>
              </LinkRow>
            ))}
          </Table>
        )}
      </div>
    </>
  );
}
