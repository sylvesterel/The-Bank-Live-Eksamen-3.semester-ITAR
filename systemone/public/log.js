import { byId, danishDate, display, el } from './dom.js';

const EVENTS = { 'show.created': 'Nyt show', 'show.updated': 'Show ændret', 'show.deleted': 'Show slettet' };
const CALLS = { POST: 'Back Office oprettede et show', PATCH: 'Back Office rettede et show', DELETE: 'Back Office slettede et show' };
const DELIVERY = {
  sending: () => 'Sender…',
  delivered: (e) => `Leveret (${e.result})${e.attempts > 1 ? `, forsøg ${e.attempts}` : ''}`,
  retrying: (e) => `Ikke leveret (${e.result}), prøver igen efter forsøg ${e.attempts}`,
  failed: (e) => `Opgivet efter ${e.attempts} forsøg (${e.result})`,
};

const changeLine = (labels) => ({ field, from, to }) =>
  el('li', {}, `${labels[field]}: `, el('del', { textContent: display(field, from) }), ' → ', el('ins', { textContent: display(field, to) }));

function titleOf(entry) {
  if (entry.kind === 'webhook') return EVENTS[entry.event];
  if (entry.error) return `Back Office blev afvist: ${entry.error}`;
  return CALLS[entry.method] ?? (entry.show ? 'Back Office hentede et show' : `Back Office hentede ${entry.count} shows`);
}

function entryRow(entry, labels) {
  const webhook = entry.kind === 'webhook';
  const correction = !webhook && entry.changes?.length > 0;
  const failed = entry.error || entry.status === 'failed' || entry.status === 'retrying';
  return el(
    'li',
    { className: [entry.kind, correction && 'correction', failed && 'problem'].filter(Boolean).join(' ') },
    el('time', { dateTime: entry.at, textContent: new Date(entry.at).toLocaleTimeString('da-DK') }),
    el('span', { className: 'direction', textContent: webhook ? 'Webhook ud →' : '← API-kald ind' }),
    el(
      'div',
      {},
      el('strong', { textContent: titleOf(entry) }),
      entry.show ? ` ${entry.show.artist}, ${danishDate(entry.show.startDate)}${entry.show.venue ? `, ${entry.show.venue}` : ''}` : null,
      entry.changes?.length ? el('ul', {}, ...entry.changes.map(changeLine(labels))) : null,
    ),
    el('span', {
      className: 'status',
      textContent: webhook ? DELIVERY[entry.status](entry) : `${entry.method} ${entry.path} · ${entry.status}`,
    }),
  );
}

export function renderLog(entries, labels) {
  const rows = entries.map((entry) => entryRow(entry, labels));
  byId('log').replaceChildren(...(rows.length ? rows : [el('li', { className: 'empty', textContent: 'Ingen trafik endnu' })]));
}
