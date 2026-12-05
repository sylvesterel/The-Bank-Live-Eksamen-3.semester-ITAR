import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { api } from '../api.js';
import { plural, shortDate } from '../format.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import RejectForm, { linkClass } from './RejectForm.jsx';
import useList from '../useList.js';
import Table from './Table.jsx';

const headers = ['Felt', 'SystemOne → ret til', ''];

// Spejler requireCoordinator på serveren, som afgør det (constitution III): kun den ansvarlige koordinator og
// administratorerne retter i SystemOne. Andre ser listen uden handlinger, så de ikke møder en afvisning.
function useCanResolve() {
  const me = useOutletContext();
  const { list: settings } = useList('/api/settings');
  const coordinator = settings?.responsibleCoordinator ?? null;
  return { canResolve: me.role === 'admin' || coordinator?.id === me.id, coordinator };
}

// Hierarki: showet er en stille kontekstlinje over sine rettelser, og kun den rettede værdi er fremhævet.
// Stregen står over gruppen, ikke under showlinjen, så showet hører sammen med sine egne rettelser.
// Afkrydsning på showet kun ved flere rettelser; ellers er rækkens egen nok.
function ShowGroup({ rows, first, readOnly, selected, onToggle, rejecting, onReject, onRejecting }) {
  const { show, artist, showId } = rows[0];
  const all = rows.every((c) => selected.has(c.id));
  const context = (
    <span className="text-muted">
      {shortDate(show.startDate, show.endDate)} {show.startDate.slice(0, 4)} ·{' '}
      <Link to={`/shows/${showId}`} className="text-ink underline-offset-4 hover:underline">
        {show.venue || 'Show'}
      </Link>{' '}
      · {artist.name}
    </span>
  );
  return (
    <>
      <tr>
        <th
          colSpan={headers.length + (readOnly ? 0 : 1)}
          scope="colgroup"
          className={`pt-5 pb-1 text-left text-label font-normal ${first ? '' : 'border-t border-ink'}`}
        >
          {rows.length > 1 && !readOnly ? (
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={all} onChange={() => onToggle(rows.map((c) => c.id), !all)} />
              {context}
            </label>
          ) : (
            context
          )}
        </th>
      </tr>
      {rows.map((c) => (
        <tr key={c.id} className="normal-case">
          {!readOnly && (
            <td>
              <input
              type="checkbox"
              aria-label={`Vælg rettelsen af ${c.label} på ${show.venue ?? 'showet'}`}
              checked={selected.has(c.id)}
                onChange={() => onToggle([c.id], !selected.has(c.id))}
              />
            </td>
          )}
          <td className="text-label text-muted uppercase">{c.label}</td>
          {/* max-w-0 + w-full giver værdierne resten af bredden og afkorter dem i stedet for at sprænge tabellen. */}
          <td className="w-full max-w-0">
            <div className="flex items-baseline gap-4">
              <span className="truncate" title={`${c.systemoneValue || '–'} → ${c.correctedValue || '–'}`}>
                <del className="text-muted">{c.systemoneValue || '–'}</del> <span className="text-muted">→</span>{' '}
                <span className="font-medium">{c.correctedValue || '–'}</span>
              </span>
              <span className="shrink-0 text-label text-muted">
                {c.createdBy?.name}
                {c.applied && <span title="Står allerede på showet"> · agentrettelse</span>}
              </span>
            </div>
          </td>
          <td className="text-right">
            {readOnly ? null : rejecting === c.id ? (
              <RejectForm correction={c} onReject={onReject} onCancel={() => onRejecting(null)} />
            ) : (
              <button type="button" className={`text-label text-muted hover:text-ink ${linkClass}`} onClick={() => onRejecting(c.id)}>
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
  const { canResolve, coordinator } = useCanResolve();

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
          {plural(corrections.length, 'rettelse', 'rettelser')} på {plural(byShow.size, 'show', 'shows')}.{' '}
          {canResolve
            ? 'Ret dem i SystemOne, sæt kryds ved dem, du har rettet, og bekræft.'
            : `Kun den ansvarlige koordinator${coordinator ? ` (${coordinator.name})` : ''} og administratorer retter dem i SystemOne.`}
        </p>
        {canResolve && (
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
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <Table
        label="Åbne rettelser"
        headers={
          canResolve
            ? [
                <input key="all" type="checkbox" aria-label="Vælg alle" checked={allSelected} onChange={() => toggle(corrections.map((c) => c.id), !allSelected)} />,
                ...headers,
              ]
            : headers
        }
      >
        {[...byShow].map(([showId, rows], i) => (
          <ShowGroup key={showId} rows={rows} first={i === 0} readOnly={!canResolve} selected={selected} onToggle={toggle} rejecting={rejecting} onReject={reject} onRejecting={setRejecting} />
        ))}
      </Table>
    </div>
  );
}
