import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import AnswerState from '../components/AnswerState.jsx';
import Button, { textLink } from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import FreelancerFrame from '../components/FreelancerFrame.jsx';
import FreelancerShow, { sharedDue } from '../components/FreelancerShow.jsx';
import PageHead from '../components/PageHead.jsx';
import { dateText, dueText, place, plural } from '../format.js';
import useList from '../useList.js';

// Login med freelancer-fanen valgt og "Mine shows" bagefter, hvor alle shows kan besvares
const loginState = { tab: 'freelancer', from: '/mine-shows' };

const options = [
  ['accepted', 'Kan', '✓', 'has-checked:bg-mint'],
  ['declined', 'Kan ikke', '✕', 'has-checked:border-ink has-checked:font-medium'],
];

// Kan / Kan ikke som to store valg, så de rammes med en tommelfinger. Ægte radioknapper bag, så valget kan læses og
// ændres med tastatur og skærmlæser.
function Choice({ show, value, onChange }) {
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="sr-only">{`Kan du spille ${dateText(show.startDate, show.endDate)} ${place(show)}?`}</legend>
      {options.map(([key, label, glyph, checked]) => (
        <label
          key={key}
          className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-dashed border-muted uppercase tracking-wider has-checked:border-solid has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${checked}`}
        >
          <input type="radio" name={`show-${show.id}`} className="sr-only" checked={value === key} onChange={() => onChange(key)} />
          <span aria-hidden="true">{glyph}</span>
          {label}
        </label>
      ))}
    </fieldset>
  );
}

// Kvitteringen gentager svaret, så freelanceren kan se, at det blev, som de mente.
function Receipt({ name, answered, reason }) {
  return (
    <div className="flex max-w-prose flex-col gap-5 normal-case">
      <p role="status" className="self-start bg-mint px-2 py-1">
        Tak, {name}. Dit svar er sendt.
      </p>
      <ul className="flex flex-col border border-ink bg-paper px-4">
        {answered.map(({ show, answer }) => (
          <li key={show.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-soft py-3 last:border-0">
            <span>
              <span className="font-medium">{dateText(show.startDate, show.endDate)}</span> {place(show)}
            </span>
            <AnswerState state={answer} quiet />
          </li>
        ))}
      </ul>
      {reason && <p>Din begrundelse: "{reason}"</p>}
      <Link to="/login" state={loginState} className={textLink}>
        Log ind med din mail for at se alle dine shows →
      </Link>
    </div>
  );
}

// 003 FR-028: mailens link, uden login. Ét svar for hele linket, og så er det brugt, så alle shows skal have et
// valg. Et tidligere svar står som valgt med sin begrundelse; sendes det uændret igen, er det intet nyt svar.
export default function AnswerLinkPage() {
  const { token } = useParams();
  const { list: link, error } = useList(`/api/answer-links/${token}`);
  const [chosen, setChosen] = useState({});
  const [sendError, setSendError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const open = link?.shows.filter((s) => !s.cancelled) ?? [];
  const choiceOf = (s) => chosen[s.id] ?? (['accepted', 'declined'].includes(s.state) ? s.state : undefined);
  const declined = open.filter((s) => choiceOf(s) === 'declined');
  const missing = open.filter((s) => !choiceOf(s));
  const earlierReason = open.find((s) => s.state === 'declined')?.reason ?? '';
  const due = sharedDue(open);
  const changed = open.filter((s) => s.changes).length;

  async function submit(event) {
    event.preventDefault();
    if (missing.length) {
      setSendError(`Du mangler at svare på ${plural(missing.length, 'show', 'shows')}.`);
      document.getElementsByName(`show-${missing[0].id}`)[0].focus();
      return;
    }
    setSendError('');
    const reason = declined.length ? new FormData(event.currentTarget).get('reason').trim() : undefined;
    const ids = (answer) => open.filter((s) => choiceOf(s) === answer).map((s) => s.id);
    try {
      await api(`/api/answer-links/${token}/answers`, { method: 'POST', body: { accepted: ids('accepted'), declined: ids('declined'), reason } });
    } catch (err) {
      setSendError(err.message);
      return;
    }
    setReceipt({ answered: open.map((show) => ({ show, answer: choiceOf(show) })), reason });
  }

  return (
    <FreelancerFrame right={link && <span>{link.name}</span>}>
      {error && (
        <>
          <PageHead title="Log ind for at svare" />
          {/* Et brugt eller udløbet link er ikke en fejl, freelanceren skal rette; login viser alle shows */}
          <div className="flex max-w-prose flex-col items-start gap-5 leading-relaxed normal-case">
            <p className="text-lead">{error}</p>
            <p>Log ind med din mail, så får du en kode. Så kan du se og svare på alle dine shows.</p>
            <Button as={Link} to="/login" state={loginState}>
              Log ind <span aria-hidden="true">→</span>
            </Button>
          </div>
        </>
      )}
      {!link && !error && <p className="text-muted normal-case">Henter shows …</p>}
      {receipt && <Receipt name={link.name} {...receipt} />}

      {link && !receipt && (
        <form onSubmit={submit} noValidate={missing.length > 0} className="flex flex-col gap-5">
          <PageHead
            title="Kan du spille disse shows?"
            meta={
              <span>
                Svar på hvert show{due && `, senest ${due}`}. Linket virker, til du har svaret
                {due !== dueText(link.expiresAt) && `, dog højst til ${dueText(link.expiresAt)}`}.
                {changed > 0 &&
                  ` ${changed === 1 ? 'Ét show er' : `${changed} shows er`} ændret, siden du fik ${changed === 1 ? 'det' : 'dem'}, og dit tidligere svar gælder ikke længere.`}
              </span>
            }
          />
          {open.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              className="min-h-11 self-start"
              onClick={() => setChosen(Object.fromEntries(open.map((s) => [s.id, 'accepted'])))}
            >
              Jeg kan alle <span aria-hidden="true">✓</span>
            </Button>
          )}
          <div className="flex flex-col gap-3">
            {link.shows.map((s) => (
              <FreelancerShow key={s.id} show={s} dueAbove={Boolean(due)}>
                {!s.cancelled && <Choice show={s} value={choiceOf(s)} onChange={(v) => setChosen({ ...chosen, [s.id]: v })} />}
              </FreelancerShow>
            ))}
          </div>
          <div className="flex flex-col gap-5 border border-ink bg-paper p-4 normal-case">
            {declined.length > 0 && (
              <Field
                label={`Hvorfor kan du ikke? Gælder ${declined.length === 1 ? 'det show' : `alle ${declined.length} shows`}, du ikke kan`}
                name="reason"
                required
                maxLength={500}
                pattern=".*\S.*"
                defaultValue={earlierReason}
                className="max-w-xl"
              />
            )}
            <ErrorText>{sendError}</ErrorText>
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" className="min-h-11">
                Send svar <span aria-hidden="true">→</span>
              </Button>
              <span className="text-muted">
                {open.length - missing.length} af {plural(open.length, 'show', 'shows')} besvaret
              </span>
            </div>
          </div>
        </form>
      )}
    </FreelancerFrame>
  );
}
