import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button, { textLink } from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import FreelancerFrame from '../components/FreelancerFrame.jsx';
import PageHead from '../components/PageHead.jsx';
import Table from '../components/Table.jsx';
import { dateText, dueText, place, weekday } from '../format.js';
import useList from '../useList.js';

// Login med freelancer-fanen valgt og "Mine shows" bagefter, hvor alle shows kan besvares
const loginState = { tab: 'freelancer', from: '/mine-shows' };
const toLogin = (
  <Link to="/login" state={loginState} className={textLink}>
    Log ind med din mail for at se alle dine shows →
  </Link>
);

// Kan / Kan ikke for ét show. Radioknapper, så valget kan læses og ændres med tastaturet og skærmlæser.
function Choice({ show, value, onChange }) {
  return (
    <span className="flex gap-4" role="radiogroup" aria-label={`Svar for ${dateText(show.startDate, show.endDate)} ${place(show)}`}>
      {[
        ['accepted', 'Kan'],
        ['declined', 'Kan ikke'],
      ].map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center gap-2">
          <input type="radio" name={`show-${show.id}`} checked={value === key} onChange={() => onChange(key)} />
          {label}
        </label>
      ))}
    </span>
  );
}

// 003 FR-028: mailens link, uden login. Ét svar for hele linket, og så er det brugt, så alle shows skal have et
// valg. Et tidligere svar står som valgt, så freelanceren kun skal ændre det, der er nyt.
export default function AnswerLinkPage() {
  const { token } = useParams();
  const { list: link, error } = useList(`/api/answer-links/${token}`);
  const [chosen, setChosen] = useState({});
  const [sendError, setSendError] = useState('');
  const [done, setDone] = useState(false);
  const open = link?.shows.filter((s) => !s.cancelled) ?? [];
  const choiceOf = (s) => chosen[s.id] ?? (['accepted', 'declined'].includes(s.state) ? s.state : undefined);
  const declined = open.filter((s) => choiceOf(s) === 'declined');
  const complete = open.length > 0 && open.every(choiceOf);

  async function submit(event) {
    event.preventDefault();
    setSendError('');
    const reason = declined.length ? new FormData(event.currentTarget).get('reason').trim() : undefined;
    const ids = (answer) => open.filter((s) => choiceOf(s) === answer).map((s) => s.id);
    try {
      await api(`/api/answer-links/${token}/answers`, { method: 'POST', body: { accepted: ids('accepted'), declined: ids('declined'), reason } });
    } catch (err) {
      setSendError(err.message);
      return;
    }
    setDone(true);
  }

  return (
    <FreelancerFrame right={link && <span>{link.name}</span>}>
      <PageHead title="Dit svar" />
      {/* Et brugt eller udløbet link beder om login, hvor freelanceren kan se og svare på alle sine shows */}
      {error && (
        <div className="flex max-w-prose flex-col items-start gap-5 normal-case">
          <ErrorText>{error}</ErrorText>
          <Button as={Link} to="/login" state={loginState}>
            Log ind <span aria-hidden="true">→</span>
          </Button>
        </div>
      )}
      {!link && !error && <p className="text-muted normal-case">Henter shows …</p>}
      {done && (
        <p role="status" className="flex max-w-prose flex-col gap-3 normal-case">
          <span className="self-start bg-mint px-2 py-1">Tak, {link.name}. Dit svar er registreret.</span>
          {toLogin}
        </p>
      )}

      {link && !done && (
        <form onSubmit={submit} className="flex flex-col gap-5">
          <p className="max-w-prose leading-relaxed normal-case">
            Svar for hvert show, om du kan. Her er alle de shows, du mangler at svare på. Linket virker, til du har svaret,
            dog højst til {dueText(link.expiresAt)}.
          </p>
          {open.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => setChosen(Object.fromEntries(open.map((s) => [s.id, 'accepted'])))}
            >
              Jeg kan alle <span aria-hidden="true">✓</span>
            </Button>
          )}
          {/* Linket samler alle de shows, freelanceren mangler at svare på, også for andre artister, én artist ad gangen */}
          {[...Map.groupBy(link.shows, (s) => s.artist.name)].map(([artist, shows]) => (
            <section key={artist} aria-label={artist} className="flex flex-col gap-3">
              <h2 className="font-display text-2xl font-semibold tracking-display normal-case">{artist}</h2>
              <Table label={`Shows for ${artist}`} framed headers={['Dato', 'Tid', 'Sted', 'Setup', 'Din rolle', 'Svar']}>
                {shows.map((s) => (
                  <tr key={s.id} className={`normal-case ${s.cancelled ? 'text-muted' : ''}`}>
                    <td>
                      <span className="block">{weekday(s.startDate, s.endDate)}</span>
                      {dateText(s.startDate, s.endDate)}
                    </td>
                    <td>{s.timeText}</td>
                    <td>
                      <span className="block font-medium">{place(s)}</span>
                      <span className="block max-w-80 truncate text-muted">{[s.setLength, s.stage, s.notes].filter(Boolean).join(' · ')}</span>
                    </td>
                    <td>{s.setupName}</td>
                    <td>{s.relation}</td>
                    <td>
                      {s.cancelled ? 'Aflyst' : <Choice show={s} value={choiceOf(s)} onChange={(v) => setChosen({ ...chosen, [s.id]: v })} />}
                    </td>
                  </tr>
                ))}
              </Table>
            </section>
          ))}
          {declined.length > 0 && (
            <Field label="Hvorfor kan du ikke?" name="reason" required maxLength={500} pattern=".*\S.*" className="max-w-xl" />
          )}
          <ErrorText>{sendError}</ErrorText>
          <Button type="submit" disabled={!complete} className="self-start">
            Send svar <span aria-hidden="true">→</span>
          </Button>
        </form>
      )}
    </FreelancerFrame>
  );
}
