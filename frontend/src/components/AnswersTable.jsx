import { Fragment } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { monthText, place, shortDate } from '../format.js';
import AnswerState, { DoubleBooked } from './AnswerState.jsx';
import { answerOrder, ShowStaffingState, staffingHref } from './StaffingMarks.jsx';
import Table, { LinkRow } from './Table.jsx';

const headers = ['Dato', 'Artist · setup', 'Sted', 'Bemanding', 'Freelancere og svar'];

// Svarene som tal per svar i én flydende linje, så et show med et helt band er én eller to linjer. Kun dem, der kræver
// opfølgning (Kan ikke, manglende svar og dobbeltbooket), står med navn, så man ser hvem; relationen står i title. En
// søgning på en freelancer (006 FR-008) viser og fremhæver dem, den finder, også med "Kan". En deaktiveret freelancer
// tæller ikke med i svarene og står derfor kun som et stille antal.
const named = new Set(['declined', 'awaiting', 'assumed']);

function MemberAnswers({ members, search }) {
  const active = members.filter((m) => m.isActive);
  const byState = Map.groupBy(active, (m) => m.state ?? 'unsent');
  const inactive = members.length - active.length;
  const found = (m) => search && m.name.toLowerCase().includes(search);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {answerOrder
        .filter((state) => byState.has(state))
        .map((state) => {
          const people = byState.get(state);
          const shown = people.filter((m) => named.has(state) || found(m) || m.alsoOn.length > 0);
          return (
            <li key={state} className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              {people.length} <AnswerState state={state} />
              {shown.map((m, i) => (
                <span key={m.freelancerId} title={m.relation}>
                  {found(m) ? <mark className="bg-mint font-medium text-ink">{m.name}</mark> : m.name}
                  {m.alsoOn.length > 0 && (
                    <>
                      {' '}
                      <DoubleBooked alsoOn={m.alsoOn} />
                    </>
                  )}
                  {i < shown.length - 1 && ','}
                </span>
              ))}
            </li>
          );
        })}
      {inactive > 0 && <li className="text-muted">{inactive} deaktiveret</li>}
    </ul>
  );
}

// Svar-matrixen (004 FR-006): én række per show med hver freelancers svar, grupperet per måned som showlisten. Et show
// åbnes i bemandingen, hvis det er i produktion, ellers på showsiden; brødkrummen fører tilbage hertil med filtrene.
export default function AnswersTable({ shows }) {
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const query = params.get('q')?.toLowerCase() ?? '';
  const from = [pathname + search, 'Shows og svar'];
  const months = Map.groupBy(shows, (s) => s.startDate.slice(0, 7));

  return (
    <Table label="Shows og freelancernes svar" headers={headers} framed>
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
              {/* Stedet afkortes, så svarene får bredden og et band står på få linjer */}
              <td>
                <span className="block max-w-56 truncate" title={place(s)}>
                  {place(s)}
                </span>
              </td>
              <td>
                <ShowStaffingState state={s.state} />
              </td>
              <td className="whitespace-normal">
                {s.members.length === 0 ? (
                  <span className="text-muted">Ingen freelancere</span>
                ) : (
                  <MemberAnswers members={s.members} search={query} />
                )}
              </td>
            </LinkRow>
          ))}
        </Fragment>
      ))}
    </Table>
  );
}
