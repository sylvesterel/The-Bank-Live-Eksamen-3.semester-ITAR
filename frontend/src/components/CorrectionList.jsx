import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { plural, shortDate } from '../format.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import RejectForm, { linkClass } from './RejectForm.jsx';
import Table from './Table.jsx';

const headers = ['Felt', 'SystemOne → ret til', 'Rettet af', ''];

// Én linje per show over dets rettelser, så show, artist og dato ikke gentages på hver række (rækkefølgen er
// som i SystemOne: show, felt, værdi). Afkrydsningen på showlinjen vælger alle showets rettelser.
function ShowGroup({ rows, selected, onToggle, rejecting, onReject, onRejecting }) {
  const { show, artist, showId } = rows[0];
  const all = rows.every((c) => selected.has(c.id));
  return (
    <>
      <tr>
        <th colSpan={headers.length + 1} scope="colgroup" className="border-b border-ink pt-4 pb-1.5 text-left font-normal normal-case">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={all} onChange={() => onToggle(rows.map((c) => c.id), !all)} />
            <span>
              {shortDate(show.startDate, show.endDate)} {show.startDate.slice(0, 4)} ·{' '}
              <Link to={`/shows/${showId}`} className="font-medium underline-offset-4 hover:underline">
                {show.venue || 'Show'}
              </Link>{' '}
              <span className="text-muted">· {artist.name}</span>
            </span>
          </label>
        </th>
      </tr>
      {rows.map((c) => (
        <tr key={c.id} className="normal-case">
          <td>
            <input
              type="checkbox"
              aria-label={`Vælg rettelsen af ${c.label} på ${show.venue ?? 'showet'}`}
              checked={selected.has(c.id)}
              onChange={() => onToggle([c.id], !selected.has(c.id))}
            />
          </td>
          <td>{c.label}</td>
          {/* max-w-0 + w-full giver værdierne resten af bredden og afkorter dem i stedet for at sprænge tabellen. */}
          <td className="w-full max-w-0">
            <div className="truncate" title={`${c.systemoneValue || '–'} → ${c.correctedValue || '–'}`}>
              <span className="text-muted">{c.systemoneValue || '–'}</span> → <span className="font-medium">{c.correctedValue || '–'}</span>
            </div>
          </td>
          <td>
            <span className="flex items-center gap-2">
              {c.createdBy?.name}
              {c.applied && (
                <span title="Agentrettelse, står allerede på showet" className="border border-ink px-1.5 py-0.5 text-label uppercase">
                  Agent
                </span>
              )}
            </span>
          </td>
          <td>
            {rejecting === c.id ? (
              <RejectForm correction={c} onReject={onReject} onCancel={() => onRejecting(null)} />
            ) : (
              <button type="button" className={linkClass} onClick={() => onRejecting(c.id)}>
                Afvis<span className="sr-only"> rettelsen af {c.label}</span>
              </button>
            )}
          </td>
        </tr>
      ))}
    </>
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
  const byShow = Map.groupBy(corrections, (c) => c.showId);

  function toggle(changed, on) {
    const next = new Set(selected);
    changed.forEach((id) => (on ? next.add(id) : next.delete(id)));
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
    const text = ids.length === 1 ? 'Rettelsen er markeret som rettet i SystemOne.' : `${ids.length} rettelser er markeret som rettet i SystemOne.`;
    if (await run(() => api('/api/corrections/done', { method: 'POST', body: { ids } }), text)) setSelected(new Set());
    setConfirming(false);
  }

  async function reject(id, reason) {
    if (await run(() => api(`/api/corrections/${id}/reject`, { method: 'POST', body: { reason } }), 'Rettelsen er afvist.')) setRejecting(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose leading-relaxed text-muted normal-case">
          {plural(corrections.length, 'rettelse', 'rettelser')} på {plural(byShow.size, 'show', 'shows')}. Ret dem i SystemOne,
          sæt kryds ved dem, du har rettet, og bekræft.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {confirming ? (
            <>
              <span className="normal-case">Er {ids.length === 1 ? 'rettelsen' : `de ${ids.length} rettelser`} rettet i SystemOne?</span>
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
          <input key="all" type="checkbox" aria-label="Vælg alle" checked={allSelected} onChange={() => toggle(corrections.map((c) => c.id), !allSelected)} />,
          ...headers,
        ]}
      >
        {[...byShow].map(([showId, rows]) => (
          <ShowGroup key={showId} rows={rows} selected={selected} onToggle={toggle} rejecting={rejecting} onReject={reject} onRejecting={setRejecting} />
        ))}
      </Table>
    </div>
  );
}
