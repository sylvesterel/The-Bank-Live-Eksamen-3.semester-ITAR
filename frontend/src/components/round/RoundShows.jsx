import { Link } from 'react-router';
import { dateText, place, plural } from '../../format.js';
import { quietLink } from '../Button.jsx';
import Section from '../Section.jsx';
import { AnswerCounts, ShowStaffingState, staffingHref } from '../StaffingMarks.jsx';
import Table, { LinkRow } from '../Table.jsx';
import Tag from '../Tag.jsx';
import { weekText } from '../RoundPipeline.jsx';
import ArtistState from './ArtistState.jsx';

const headers = ['Dato', 'Tid', 'Sted', 'Bemanding', 'Freelancernes svar'];

// Få artister står åbne; mange foldes sammen, så siden kan overskues og den, man leder efter, åbnes.
const OPEN_UP_TO = 3;

// På store skærme står artisternes linjer i faste kolonner under én overskrift, så øjet kan læse ned ad en kolonne;
// på små skærme brydes linjen, og hver værdi bærer sin egen etiket.
const columns = 'flex flex-wrap items-center gap-x-3 gap-y-1 lg:grid lg:grid-cols-[1rem_minmax(0,1.2fr)_13rem_minmax(0,1fr)_minmax(0,1fr)_5rem_6rem]';

// Agent og produktionsansvarlig som stille tekst: runden er lukket, så en manglende person er historik, ikke en opgave.
function Person({ label, person }) {
  return (
    <span className="truncate">
      <span className="text-label text-muted uppercase lg:sr-only">{label} </span>
      {person?.name ?? <span className="text-muted">ingen</span>}
    </span>
  );
}

// Rundens artister med status, agent og produktionsansvarlig ved lukningen og deres shows med bemandingssvarene, som de
// er nu (004 FR-004). Det eneste sted i en lukket runde, artisterne står, og uden handlinger, da arbejdet nu hører til en
// ny runde. En artist i produktion fører til bemandingen, så tråden fra runde til bemanding ikke forsvinder.
export default function RoundShows({ round }) {
  const shows = Map.groupBy(round.history.shows, (s) => s.artistId);
  const from = [`/runde?runde=${round.id}`, `Runde ${weekText(round)}`];

  if (round.artists.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen artister blev sendt til agenterne i runden.</p>;
  }
  return (
    <Section title="Artister og shows">
      <div className="flex flex-col">
        <div aria-hidden="true" className={`hidden border-b border-ink pb-2 text-label text-muted lg:grid ${columns}`}>
          <span />
          <span>Artist</span>
          <span>Status</span>
          <span>Agent</span>
          <span>Produktion</span>
          <span>Shows</span>
        </div>
        {round.artists.map((a) => {
          const rows = shows.get(a.artistId) ?? [];
          return (
            <details key={a.artistId} open={round.artists.length <= OPEN_UP_TO} className="group border-b border-soft py-2">
              <summary className={`cursor-pointer normal-case ${columns}`}>
                <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>
                <span className="truncate font-medium">{a.name}</span>
                <span>
                  <ArtistState state={a.state} automatic={round.automatic} />
                </span>
                <Person label="Agent" person={a.agent} />
                <Person label="Produktion" person={a.production} />
                <span className="text-muted">{plural(rows.length, 'show', 'shows')}</span>
                {a.productionAt && (
                  <Link to={`/bemanding/${a.artistId}`} state={{ from }} aria-label={`Bemanding for ${a.name}`} className={quietLink}>
                    Bemanding →
                  </Link>
                )}
              </summary>
              {rows.length > 0 && (
                <div className="pt-3 lg:pl-7">
                  <Table label={`Shows for ${a.name}`} headers={headers}>
                    {rows.map((s) => (
                      <LinkRow key={s.id} to={staffingHref(s)} state={{ from }} className="normal-case">
                        <td>
                          <Link to={staffingHref(s)} state={{ from }} className="underline-offset-4 hover:underline">
                            {dateText(s.startDate, s.endDate)}
                          </Link>
                        </td>
                        <td className="text-muted">{s.timeText || '–'}</td>
                        <td>{place(s)}</td>
                        <td>{s.cancelled ? <Tag look="idle">Aflyst</Tag> : <ShowStaffingState state={s.state} />}</td>
                        <td className="whitespace-normal">
                          <AnswerCounts answers={s.answers} quiet />
                        </td>
                      </LinkRow>
                    ))}
                  </Table>
                </div>
              )}
            </details>
          );
        })}
      </div>
    </Section>
  );
}
