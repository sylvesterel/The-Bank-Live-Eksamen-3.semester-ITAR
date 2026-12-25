import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { shortDate } from '../format.js';
import Button, { quietLink } from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import RejectForm from './RejectForm.jsx';
import { useCanResolve } from '../useMode.js';
import Table from './Table.jsx';

const headers = ['Felt', 'SystemOne → ret til', 'Rettet af', ''];

// I manuel drift har nogen rettet i SystemOne og melder det her; i automatisk drift er godkendelsen selve rettelsen.
const wording = {
  manual: {
    button: (n) => `Rettet i SystemOne (${n})`,
    confirm: (n) => `Er ${n === 1 ? 'rettelsen' : `de ${n} rettelser`} rettet i SystemOne?`,
    ok: 'OK',
    done: (n) => (n === 1 ? 'Rettelsen er markeret som rettet i SystemOne.' : `${n} rettelser er markeret som rettet i SystemOne.`),
    readOnly: (coordinator) => `Kun ${coordinator ? coordinator.name : 'den ansvarlige koordinator'} og administratorer retter i SystemOne.`,
  },
  automatic: {
    button: (n) => `Godkend og ret i SystemOne (${n})`,
    confirm: (n) => `Skriv ${n === 1 ? 'rettelsen' : `de ${n} rettelser`} i SystemOne?`,
    ok: 'Skriv',
    done: (n) => (n === 1 ? 'Rettelsen er skrevet til SystemOne.' : `${n} rettelser er skrevet til SystemOne.`),
    readOnly: () => 'Kun administratorer godkender rettelser til SystemOne.',
  },
};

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
            <div className="truncate" title={`${c.systemoneValue || '–'} → ${c.correctedValue || '–'}`}>
              <del className="text-muted">{c.systemoneValue || '–'}</del> <span className="text-muted">→</span>{' '}
              <span className="font-medium">{c.correctedValue || '–'}</span>
            </div>
          </td>
          <td className="text-label text-muted">
            {c.createdBy?.name}
            {c.kind === 'agent' && ' · agent'}
          </td>
          <td className="text-right">
            {readOnly ? null : rejecting === c.id ? (
              <RejectForm correction={c} onReject={onReject} onCancel={() => onRejecting(null)} />
            ) : (
              <button type="button" className={quietLink} onClick={() => onRejecting(c.id)}>
                Afvis<span className="sr-only"> rettelsen af {c.label}</span>
              </button>
            )}
          </td>
        </tr>
      ))}
    </>
  );
}

// Åbne rettelser, der skal rettes i SystemOne (trin 3, trin 6 og /opgaver/ret). Kalderen vælger, hvilke der vises. Med
// ownNotice={false} viser kalderen selv kvitteringen fra onChanged, så den overlever, at listen bliver tom.
export default function CorrectionList({ corrections, onChanged, ownNotice = true }) {
  const [selected, setSelected] = useState(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { canResolve, coordinator, automatic } = useCanResolve();
  const text = wording[automatic ? 'automatic' : 'manual'];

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
    if (ownNotice) setNotice(done);
    await onChanged(done);
    return true;
  }

  async function done() {
    setBusy(true);
    if (await run(() => api('/api/corrections/done', { method: 'POST', body: { ids } }), text.done(ids.length))) setSelected(new Set());
    setBusy(false);
    setConfirming(false);
  }

  async function reject(id, reason) {
    if (await run(() => api(`/api/corrections/${id}/reject`, { method: 'POST', body: { reason } }), 'Rettelsen er afvist.')) setRejecting(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {!canResolve && (
          <p className="mr-auto text-muted normal-case">
            {text.readOnly(coordinator)}
          </p>
        )}
        {canResolve && (
          <div className="flex flex-wrap items-center gap-3">
            {confirming ? (
              <>
                <span className="normal-case">{text.confirm(ids.length)}</span>
                <Button disabled={ids.length === 0 || busy} onClick={done}>
                  {text.ok} <span aria-hidden="true">→</span>
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Annullér
                </Button>
              </>
            ) : (
              // Kun sort, når noget er valgt, så den ikke konkurrerer med sidens andre handlinger.
              <Button variant={ids.length > 0 ? 'primary' : 'ghost'} disabled={ids.length === 0} onClick={() => setConfirming(true)}>
                {text.button(ids.length)} <span aria-hidden="true">→</span>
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
