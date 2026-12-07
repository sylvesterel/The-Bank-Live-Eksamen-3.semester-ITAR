import { Fragment } from 'react';
import { Link, useLocation } from 'react-router';
import { monthText, place, shortDate } from '../format.js';
import AnswerState from './AnswerState.jsx';
import { ShowStaffingState, staffingHref } from './StaffingMarks.jsx';
import Table, { LinkRow } from './Table.jsx';
import Tag from './Tag.jsx';

const headers = ['Dato', 'Artist · setup', 'Sted', 'Bemanding', 'Freelancere og svar'];

// Kort mærke per freelancer: navn, relation og svaret i form og tekst, så det kan læses uden farvesyn. En deaktiveret
// freelancer tæller ikke med i svarene og står derfor stille.
function MemberChip({ member: m }) {
  return (
    <li className="flex items-center gap-1.5">
      <span>
        {m.name} <span className="text-muted">({m.relation})</span>
      </span>
      {m.isActive ? <AnswerState state={m.state ?? 'unsent'} /> : <Tag look="idle">Deaktiveret</Tag>}
    </li>
  );
}

// Svar-matrixen (004 FR-006): én række per show med hver freelancers svar, grupperet per måned som showlisten. Et show
// åbnes i bemandingen, hvis det er i produktion, ellers på showsiden; brødkrummen fører tilbage hertil med filtrene.
export default function AnswersTable({ shows }) {
  const { pathname, search } = useLocation();
  const from = [pathname + search, 'Shows og svar'];
  const months = Map.groupBy(shows, (s) => s.startDate.slice(0, 7));

  return (
    <div className="border border-ink bg-paper px-3">
      <Table label="Shows og freelancernes svar" headers={headers}>
        {[...months].map(([month, rows], i) => (
          <Fragment key={month}>
            <tr>
              <th
                colSpan={headers.length}
                scope="colgroup"
                className={`pt-5 pb-1 text-left text-label leading-none font-normal ${i === 0 ? '' : 'border-t border-ink'}`}
              >
                <span className="font-medium">{monthText(rows[0].startDate)}</span>
              </th>
            </tr>
            {rows.map((s) => (
              <LinkRow key={s.id} to={staffingHref(s)} state={{ from }} className="align-top normal-case">
                <td>
                  <Link to={staffingHref(s)} state={{ from }} className="font-medium underline-offset-4 hover:underline">
                    {shortDate(s.startDate, s.endDate)}
                  </Link>
                  {s.timeText && <span className="block text-muted">{s.timeText}</span>}
                </td>
                <td>
                  {s.artistName}
                  {s.setupName && <span className="text-muted"> · {s.setupName}</span>}
                </td>
                <td className="whitespace-normal">{place(s)}</td>
                <td>
                  <ShowStaffingState state={s.state} />
                </td>
                <td className="whitespace-normal">
                  {s.members.length === 0 ? (
                    <span className="text-muted">Ingen freelancere</span>
                  ) : (
                    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {s.members.map((m) => (
                        <MemberChip key={m.freelancerId} member={m} />
                      ))}
                    </ul>
                  )}
                </td>
              </LinkRow>
            ))}
          </Fragment>
        ))}
      </Table>
    </div>
  );
}
