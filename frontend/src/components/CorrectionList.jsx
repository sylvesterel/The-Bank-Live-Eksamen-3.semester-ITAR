import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { shortDate } from '../format.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import Table from './Table.jsx';

const linkClass = 'cursor-pointer uppercase underline underline-offset-4 hover:bg-mint';

function RejectForm({ correction, onReject, onCancel }) {
  function submit(event) {
    event.preventDefault();
    onReject(correction.id, new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-3">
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
      <button type="submit" className={linkClass}>
        Afvis
      </button>
      <button type="button" className={linkClass} onClick={onCancel}>
        Annullér
      </button>
    </form>
  );
}

// Åbne rettelser, der skal rettes i SystemOne (trin 3, trin 6 og /opgaver/ret). Kalderen vælger, hvilke der vises.
export default function CorrectionList({ corrections, onChanged }) {
  const [selected, setSelected] = useState(new Set());
  const [confirming, setConfirming] = useState(false);
  const [rejecting, setRejecting] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Kun rettelser, der stadig er på listen, så en rettelse lukket af en anden aldrig sendes med.
  const ids = corrections.map((c) => c.id).filter((id) => selected.has(id));
  const allSelected = corrections.length > 0 && ids.length === corrections.length;

  function toggle(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function run(request, done) {
    setError('');
    setNotice('');
    try {
      await request();
    } catch (err) {
      setError(err.message);
      return false;
    }
    setNotice(done);
    await onChanged();
    return true;
  }

  async function done() {
    const done = ids.length === 1 ? 'Rettelsen er markeret som rettet i SystemOne.' : `${ids.length} rettelser er markeret som rettet i SystemOne.`;
    if (await run(() => api('/api/corrections/done', { method: 'POST', body: { ids } }), done)) setSelected(new Set());
    setConfirming(false);
  }

  async function reject(id, reason) {
    if (await run(() => api(`/api/corrections/${id}/reject`, { method: 'POST', body: { reason } }), 'Rettelsen er afvist.')) setRejecting(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose leading-relaxed text-muted normal-case">
          Ret felterne i SystemOne, markér dem, du har rettet, og bekræft.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {confirming ? (
            <>
              <span className="normal-case">
                Er {ids.length === 1 ? 'rettelsen' : `de ${ids.length} rettelser`} rettet i SystemOne?
              </span>
              <Button disabled={ids.length === 0} onClick={done}>
                OK <span aria-hidden="true">→</span>
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Annullér
              </Button>
            </>
          ) : (
            // Kun sort, når noget er valgt, så den ikke konkurrerer med sidens andre handlinger.
            <Button variant={ids.length > 0 ? 'primary' : 'ghost'} disabled={ids.length === 0} onClick={() => setConfirming(true)}>
              Rettet i SystemOne ({ids.length}) <span aria-hidden="true">→</span>
            </Button>
          )}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <Table
        label="Åbne rettelser"
        headers={[
          <input
            key="all"
            type="checkbox"
            aria-label="Vælg alle"
            checked={allSelected}
            onChange={() => setSelected(new Set(allSelected ? [] : corrections.map((c) => c.id)))}
          />,
          'Show',
          'Artist',
          'Felt',
          'SystemOne',
          'Ret til',
          'Rettet af',
          '',
        ]}
      >
        {corrections.map((c) => (
          <tr key={c.id}>
            <td>
              <input
                type="checkbox"
                aria-label={`Vælg rettelsen af ${c.label} på ${c.show.venue ?? 'showet'}`}
                checked={selected.has(c.id)}
                onChange={() => toggle(c.id)}
              />
            </td>
            <td className="normal-case">
              {shortDate(c.show.startDate, c.show.endDate)} ·{' '}
              <Link to={`/shows/${c.showId}`} className="font-medium underline-offset-4 hover:underline">
                {c.show.venue || 'Show'}
              </Link>
            </td>
            <td className="normal-case">{c.artist.name}</td>
            <td className="normal-case">{c.label}</td>
            <td className="max-w-48 truncate normal-case" title={c.systemoneValue ?? ''}>
              {c.systemoneValue || '–'}
            </td>
            <td className="max-w-48 truncate font-medium normal-case" title={c.correctedValue ?? ''}>
              {c.correctedValue || '–'}
            </td>
            <td className="normal-case">
              <span className="flex items-center gap-2">
                {c.createdBy.name}
                {c.applied && (
                  <span title="Agentrettelse, står allerede på showet" className="border border-ink px-1.5 py-0.5 text-label uppercase">
                    Agent
                  </span>
                )}
              </span>
            </td>
            <td>
              {rejecting === c.id ? (
                <RejectForm correction={c} onReject={reject} onCancel={() => setRejecting(null)} />
              ) : (
                <button type="button" className={linkClass} onClick={() => setRejecting(c.id)}>
                  Afvis
                </button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
