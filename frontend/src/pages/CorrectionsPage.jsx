import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table from '../components/Table.jsx';
import { dateText } from '../format.js';
import useList from '../useList.js';

const linkClass = 'underline underline-offset-4 hover:bg-mint';

function RejectForm({ correction, onReject, onCancel }) {
  function submit(event) {
    event.preventDefault();
    onReject(correction.id, new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <input
        name="reason"
        aria-label={`Begrundelse for at afvise rettelsen af ${correction.label}`}
        placeholder="Begrundelse"
        required
        maxLength={500}
        // Kun mellemrum er ikke en begrundelse.
        pattern=".*\S.*"
        autoFocus
        className="min-w-40 border-0 border-b border-ink bg-transparent py-1"
      />
      <div className="flex gap-2">
        <Button type="submit" variant="ghost" size="sm">
          Afvis
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Annuller
        </Button>
      </div>
    </form>
  );
}

export default function CorrectionsPage() {
  const { list: corrections, error, run } = useList('/api/corrections');
  const [selected, setSelected] = useState(new Set());
  const [confirming, setConfirming] = useState(false);
  const [rejecting, setRejecting] = useState(null);

  // Kun rettelser, der stadig er på listen, så en rettelse lukket af en anden aldrig sendes med.
  const ids = corrections?.map((c) => c.id).filter((id) => selected.has(id)) ?? [];
  const allSelected = corrections?.length > 0 && ids.length === corrections.length;

  function toggle(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function done() {
    if (await run(() => api('/api/corrections/done', { method: 'POST', body: { ids } }))) setSelected(new Set());
    setConfirming(false);
  }

  async function reject(id, reason) {
    if (await run(() => api(`/api/corrections/${id}/reject`, { method: 'POST', body: { reason } }))) setRejecting(null);
  }

  return (
    <>
      <Link to="/opgaver" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead title="Ret i SystemOne" num="/05" />
      <ErrorText>{error}</ErrorText>
      {corrections === null && !error && <p className="text-muted">Henter rettelser …</p>}
      {corrections?.length === 0 && <EmptyState>Der er ingen åbne rettelser.</EmptyState>}

      {corrections?.length > 0 && (
        <Section title="Åbne rettelser">
          <p className="text-muted normal-case">
            Ret felterne i SystemOne, markér dem, du har rettet, og tryk "Rettet i SystemOne".
          </p>
          <Table label="Åbne rettelser" headers={['Valgt', 'Show', 'Artist', 'Felt', 'SystemOne', 'Rettet', 'Rettet af', 'Handling']}>
            {corrections.map((c) => (
              <tr key={c.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Vælg rettelsen af ${c.label} på ${c.show.venue}`}
                    checked={selected.has(c.id)}
                    onChange={() => toggle(c.id)}
                  />
                </td>
                <td className="normal-case">
                  <span className="block whitespace-nowrap">{dateText(c.show.startDate, c.show.endDate)}</span>
                  <Link to={`/shows/${c.showId}`} className={`font-display text-lg font-semibold ${linkClass}`}>
                    {c.show.venue || 'Show'}
                  </Link>
                </td>
                <td className="normal-case">{c.artist.name}</td>
                <td className="normal-case">{c.label}</td>
                <td className="normal-case">{c.systemoneValue ?? '–'}</td>
                <td className="normal-case">
                  <strong>{c.correctedValue}</strong>
                </td>
                <td className="normal-case">
                  {c.createdBy.name}
                  {c.applied && <span className="block text-[11px] text-muted">Agentrettelse, står allerede på showet</span>}
                </td>
                <td>
                  {rejecting === c.id ? (
                    <RejectForm correction={c} onReject={reject} onCancel={() => setRejecting(null)} />
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setRejecting(c.id)}>
                      Afvis
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>

          <div className="flex flex-wrap items-center gap-4 border-t border-soft pt-5">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(new Set(allSelected ? [] : corrections.map((c) => c.id)))}
              />
              Vælg alle
            </label>
            {!confirming && (
              <Button disabled={ids.length === 0} onClick={() => setConfirming(true)}>
                Rettet i SystemOne <span aria-hidden="true">→</span>
              </Button>
            )}
            {confirming && (
              <>
                <span className="normal-case">
                  Er {ids.length === 1 ? 'rettelsen' : `de ${ids.length} rettelser`} rettet i SystemOne?
                </span>
                <Button disabled={ids.length === 0} onClick={done}>
                  OK
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Annuller
                </Button>
              </>
            )}
          </div>
        </Section>
      )}
    </>
  );
}
