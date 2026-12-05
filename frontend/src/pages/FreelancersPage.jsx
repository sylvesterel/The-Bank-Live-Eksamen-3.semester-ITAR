import { Link, useLocation, useNavigate } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Table, { Status } from '../components/Table.jsx';
import useList from '../useList.js';

export default function FreelancersPage() {
  const navigate = useNavigate();
  const notice = useLocation().state?.notice;
  const { list, error } = useList('/api/freelancers');

  return (
    <>
      <PageHead title="Freelancere" />
      {notice && (
        <p role="status" className="self-start bg-mint px-2 py-1 normal-case">
          {notice}
        </p>
      )}
      <ErrorText>{error}</ErrorText>

      <div className="flex flex-col gap-2">
        <p className="text-muted normal-case">Freelancere oprettes under et setup på Artister.</p>
        {list === null && !error && <p className="text-muted normal-case">Henter freelancere …</p>}
        {list?.length === 0 && <EmptyState>Der er ingen freelancere endnu.</EmptyState>}
        {list?.length > 0 && (
          <div className="border border-ink bg-paper px-3">
            <Table label="Freelancere" headers={['Navn', 'Mail', 'Telefon', 'Setups', 'Status']}>
              {list.map((f) => (
                <tr key={f.id} onClick={() => navigate(`/freelancere/${f.id}`)} className="cursor-pointer normal-case hover:bg-soft">
                  <td className="font-medium whitespace-nowrap">
                    {/* Linket er til tastatur og skærmlæser; stopPropagation, så klikket ikke navigerer to gange. */}
                    <Link to={`/freelancere/${f.id}`} onClick={(event) => event.stopPropagation()}>
                      {f.name}
                    </Link>
                  </td>
                  <td>{f.email}</td>
                  <td className="whitespace-nowrap">{f.phone}</td>
                  <td>
                    <div className="max-w-md truncate">{f.setups.map((s) => s.systemoneName).join(', ')}</div>
                  </td>
                  <td>
                    <Status active={f.isActive} />
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </div>
    </>
  );
}
