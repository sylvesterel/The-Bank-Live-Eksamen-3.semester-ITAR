import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { api } from '../api.js';
import useLogout from '../auth/useLogout.js';
import AnswerState from '../components/AnswerState.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Logo from '../components/Logo.jsx';
import Notice from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Table from '../components/Table.jsx';
import { dateText, dueText, place, plural, weekday } from '../format.js';
import useList from '../useList.js';

// Et aflyst show kan ikke besvares; det står kun, så freelanceren ved det.
const answerable = (show) => !show.cancelled;

function Answer({ show }) {
  if (show.cancelled) return <span className="text-muted">Aflyst</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      {/* Fristen er freelancerens egen; "ledig efter fristen" er medarbejdernes sprog, så her står den bare som ikke svaret. */}
      <AnswerState state={show.state === 'assumed' ? 'awaiting' : show.state} quiet />
      {(show.state === 'awaiting' || show.state === 'assumed') && <span className="text-muted">Svar senest {dueText(show.dueAt)}</span>}
      {show.reason && <span className="whitespace-normal">"{show.reason}"</span>}
    </span>
  );
}

// Valgte shows besvares samlet: "Kan" med det samme, "Kan ikke" først med en begrundelse (FR-010).
function Answers({ chosen, run, onDone }) {
  const [declining, setDeclining] = useState(false);
  if (chosen.length === 0) return null;

  async function send(answer, reason) {
    const ok = await run(() => api('/api/my/answers', { method: 'POST', body: { showIds: chosen, answer, ...(reason && { reason }) } }));
    if (!ok) return;
    setDeclining(false);
    onDone(`Dit svar er gemt for ${plural(chosen.length, 'show', 'shows')}.`);
  }

  function decline(event) {
    event.preventDefault();
    send('declined', new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-end gap-4 border border-ink bg-paper p-4 normal-case">
      <span className="self-center font-medium">{plural(chosen.length, 'show valgt', 'shows valgt')}</span>
      {declining ? (
        <form onSubmit={decline} className="flex flex-wrap items-end gap-4">
          <Field label="Hvorfor kan du ikke?" name="reason" required maxLength={500} pattern=".*\S.*" autoFocus className="min-w-80" />
          <Button type="submit" size="sm">
            Send afvisning <span aria-hidden="true">→</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeclining(false)}>
            Annullér
          </Button>
        </form>
      ) : (
        <>
          <Button size="sm" onClick={() => send('accepted')}>
            Kan <span aria-hidden="true">✓</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeclining(true)}>
            Kan ikke <span aria-hidden="true">✕</span>
          </Button>
        </>
      )}
    </div>
  );
}

export default function MyShowsPage() {
  const me = useOutletContext();
  const { logout, error: logoutError } = useLogout();
  const { list: shows, error, run } = useList('/api/my/shows');
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState([]);
  const [notice, setNotice] = useState('');

  const artists = [...new Map((shows ?? []).map((s) => [String(s.artist.id), s.artist.name])).entries()];
  const artist = params.get('artist') ?? '';
  const shown = (shows ?? []).filter((s) => !artist || String(s.artist.id) === artist);
  const open = shown.filter(answerable);
  const allChosen = open.length > 0 && open.every((s) => chosen.includes(s.id));

  const toggle = (id) => setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const chooseArtist = (id) => {
    setChosen([]);
    setParams(id ? { artist: id } : {});
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-ink px-5 py-4 text-paper lg:px-12">
        <Logo className="-ml-5 w-52 lg:-ml-12" />
        <div className="flex items-center gap-4">
          <span>{me.name}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Log ud <span aria-hidden="true">→</span>
          </Button>
        </div>
      </header>

      <main className="flex flex-col gap-7 px-5 pt-5 pb-20 lg:px-12">
        <ErrorText>{logoutError || error}</ErrorText>
        <PageHead title="Mine shows" />
        <Notice>{notice}</Notice>
        {shows === null && !error && <p className="text-muted normal-case">Henter shows …</p>}
        {shows?.length === 0 && <EmptyState>Du har ingen shows endnu. Når du bliver spurgt til et show, kan du se det her.</EmptyState>}

        {shows?.length > 0 && (
          <>
            {artists.length > 1 && (
              <Field as="select" label="Artist" value={artist} onChange={(e) => chooseArtist(e.target.value)} className="max-w-sm">
                <option value="">Alle artister</option>
                {artists.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Field>
            )}
            <Answers
              chosen={chosen}
              run={run}
              onDone={(text) => {
                setChosen([]);
                setNotice(text);
              }}
            />
            <Table
              label="Mine shows"
              framed
              headers={[
                <label key="all" className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allChosen}
                    disabled={open.length === 0}
                    onChange={() => setChosen(allChosen ? [] : open.map((s) => s.id))}
                  />
                  <span className="sr-only">Vælg alle viste shows</span>
                </label>,
                'Dato',
                'Tid',
                'Sted',
                'Artist',
                'Din rolle',
                'Svar',
              ]}
            >
              {shown.map((s) => (
                <tr key={s.id} className={`normal-case ${s.cancelled ? 'text-muted' : ''}`}>
                  <td>
                    {answerable(s) && (
                      <input
                        type="checkbox"
                        checked={chosen.includes(s.id)}
                        onChange={() => toggle(s.id)}
                        aria-label={`Vælg ${dateText(s.startDate, s.endDate)} ${place(s)}`}
                      />
                    )}
                  </td>
                  <td>
                    <span className="block">{weekday(s.startDate, s.endDate)}</span>
                    {dateText(s.startDate, s.endDate)}
                  </td>
                  <td>{s.timeText}</td>
                  <td>
                    <span className="block font-medium">{place(s)}</span>
                    <span className="block max-w-80 truncate text-muted" title={[s.setLength, s.stage, s.notes].filter(Boolean).join(' · ')}>
                      {[s.setLength, s.stage, s.notes].filter(Boolean).join(' · ')}
                    </span>
                  </td>
                  <td>
                    <span className="block">{s.artist.name}</span>
                    <span className="text-muted">{s.setupName}</span>
                  </td>
                  <td>{s.relation}</td>
                  <td>
                    <Answer show={s} />
                  </td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </main>
    </div>
  );
}
