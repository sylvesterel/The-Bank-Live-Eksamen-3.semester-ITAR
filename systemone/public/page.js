/* global window */
import { byId, danishDate, display, el, send } from './dom.js';
import { openForm, setupForm } from './form.js';
import { renderLog } from './log.js';

const POLL_MS = 1000;
const HIGHLIGHT_MS = 8000; // As long as the animation in style.css

let state = { labels: {}, shows: [], log: [] };
let lastText = '';
let lastEntryId = null;
// showId -> { at, fields } for shows Back Office has just written to
const highlights = new Map();

const isComing = (show) => show.endDate >= new Date().toLocaleDateString('sv-SE');

function visibleShows() {
  const words = byId('search').value.toLowerCase().split(/\s+/).filter(Boolean);
  return state.shows
    .filter((show) => byId('past').checked || isComing(show))
    .filter((show) => {
      const text = [show.id, show.artist, show.venue, show.city, danishDate(show.startDate)].join(' ').toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.artist.localeCompare(b.artist, 'da'));
}

async function run(action) {
  try {
    await action();
    await refresh();
  } catch (err) {
    window.alert(err.message);
  }
}

function remove(show) {
  if (!window.confirm(`Slet ${show.artist} ${danishDate(show.startDate)}? Back Office får det at vide med det samme.`)) return;
  run(() => send('DELETE', `/shows/${show.id}`));
}

function row(show) {
  const highlight = highlights.get(show.id);
  const cell = (field, text, className = '') =>
    el('td', { className: `${className} ${highlight?.fields.includes(field) ? 'corrected' : ''}` }, text);
  const dates = show.endDate === show.startDate ? danishDate(show.startDate) : `${danishDate(show.startDate)} – ${danishDate(show.endDate)}`;
  const name = `${show.artist} ${danishDate(show.startDate)}`;
  const tr = el(
    'tr',
    { id: show.id },
    cell('startDate', dates, 'date'),
    cell('artist', show.artist),
    cell('venue', show.venue ?? ''),
    cell('city', show.city ?? ''),
    cell('time', show.time ?? ''),
    cell('fee', display('fee', show.fee), 'amount'),
    cell('status', show.status ?? ''),
    el(
      'td',
      { className: 'actions' },
      el('button', { type: 'button', textContent: 'Ret', ariaLabel: `Ret ${name}`, onclick: () => openForm(show, state.labels) }),
      el('button', { type: 'button', textContent: 'Slet', ariaLabel: `Slet ${name}`, onclick: () => remove(show) }),
    ),
  );
  if (highlight) {
    tr.classList.add('highlight');
    // Rows are rebuilt on every change; the delay lets the fading go on from where it was
    tr.style.animationDelay = `${highlight.at - Date.now()}ms`;
  }
  return tr;
}

function renderShows() {
  for (const [id, { at }] of highlights) if (Date.now() - at > HIGHLIGHT_MS) highlights.delete(id);
  const shows = visibleShows();
  byId('count').textContent = `${shows.length} shows`;
  byId('rows').replaceChildren(...shows.map(row));
}

// Marks what Back Office wrote since last time. On the first load everything is old.
function findCorrections() {
  const newest = state.log[0]?.id ?? 0;
  // A lower number means the fake was restarted and its log began again
  const since = lastEntryId === null || newest < lastEntryId ? newest : lastEntryId;
  lastEntryId = newest;
  const written = state.log.filter((e) => e.id > since && e.kind === 'api' && e.show && ['PATCH', 'POST'].includes(e.method));
  for (const { show, changes } of written) highlights.set(show.id, { at: Date.now(), fields: changes?.map((c) => c.field) ?? [] });
  return written[0]?.show.id;
}

async function refresh() {
  const res = await fetch('/demo/state');
  if (!res.ok) throw new Error('Siden kunne ikke hentes');
  const text = await res.text();
  if (text === lastText) return;
  lastText = text;
  const shows = JSON.stringify(state.shows);
  state = JSON.parse(text);
  const corrected = findCorrections();
  renderLog(state.log, state.labels);
  // Only when a show changed, so a webhook's new status does not take the focus from a button in the table
  if (JSON.stringify(state.shows) !== shows) renderShows();
  if (corrected) byId(corrected)?.scrollIntoView({ block: 'center' });
}

async function poll() {
  try {
    await refresh();
    byId('connection').textContent = '';
  } catch {
    byId('connection').textContent = 'Ingen forbindelse. Prøver igen…';
  }
  setTimeout(poll, POLL_MS);
}

async function simulate() {
  const button = byId('simulate');
  button.disabled = true;
  await run(async () => {
    const { changes } = await send('POST', '/simulate');
    if (changes === 0) throw new Error('Der er ingen kommende shows at ændre');
  });
  button.disabled = false;
}

setupForm(() => run(() => {}));
byId('search').addEventListener('input', renderShows);
byId('past').addEventListener('change', renderShows);
byId('create').addEventListener('click', () => openForm(null, state.labels));
byId('simulate').addEventListener('click', simulate);
poll();
