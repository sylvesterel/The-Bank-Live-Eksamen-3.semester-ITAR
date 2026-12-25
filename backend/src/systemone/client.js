import { getConfig } from '../config/env.js';
import { HttpError } from '../http/errors.js';
import { parseRow } from '../shows/import/readShowRows.js';

// The only module that talks to SystemOne's API. It returns what readShowRows returns for a file, so nothing after it
// knows where the shows came from (constitution I).

// Shorter than SystemOne waits for a webhook's answer, since the sync holds the import lock meanwhile
const TIMEOUT_MS = 8000;

// SystemOne's name for each field of shows/fields.js; the values are the same text in both
const NAMES = {
  setup: 'artist',
  venue: 'venue',
  city: 'city',
  start_date: 'startDate',
  end_date: 'endDate',
  time_text: 'time',
  set_length: 'setLength',
  setup_text: 'setup',
  notes: 'notes',
  stage: 'stage',
  systemone_status: 'status',
  fee: 'fee',
  breakeven: 'breakeven',
  currency: 'currency',
  visibility: 'visibility',
};

const unavailable = () => new HttpError(502, 'systemone_unavailable', 'SystemOne svarer ikke. Prøv igen.');

// One answer whatever went wrong; the reason is only for the log
async function request(path, options = {}) {
  const { systemone } = getConfig();
  try {
    if (!systemone) throw new Error('SYSTEMONE_* mangler i miljøet');
    const res = await fetch(systemone.url + path, {
      ...options,
      headers: { Authorization: `Bearer ${systemone.key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return await res.json();
  } catch (err) {
    console.error(`SystemOne ${options.method ?? 'GET'} ${path} fejlede: ${err.message}`);
    throw unavailable();
  }
}

export async function fetchShowRows() {
  const { shows } = await request('/shows');
  if (!Array.isArray(shows)) {
    console.error('SystemOne GET /shows svarede uden en liste');
    throw unavailable();
  }
  const rows = [];
  const errors = [];
  shows.forEach((show, i) => {
    const { values, problems } = parseRow((key) => String(show[NAMES[key]] ?? ''));
    const ref = { row: i + 1, systemoneId: show.id };
    if (problems.length) errors.push({ ...ref, message: problems.join('. ') });
    else rows.push({ ...ref, ...values });
  });
  return { rows, errors };
}

// values by our field keys, as fields.js stores them
export async function updateShow(systemoneId, values) {
  if (!systemoneId) throw new HttpError(409, 'conflict', 'Showet er ikke knyttet til SystemOne endnu. Hent fra SystemOne, og prøv igen.');
  const body = Object.fromEntries(Object.entries(values).map(([key, value]) => [NAMES[key], value]));
  await request(`/shows/${encodeURIComponent(systemoneId)}`, { method: 'PATCH', body: JSON.stringify(body) });
}
