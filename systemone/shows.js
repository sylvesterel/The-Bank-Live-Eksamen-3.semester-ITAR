// What a show is in the fake SystemOne: its fields, in the order of the xlsx extract, with the extract's headers
export const LABELS = {
  artist: 'Artist',
  venue: 'Venue',
  city: 'By',
  startDate: 'Start Dato',
  endDate: 'Slut Dato',
  time: 'Tidspunkt',
  setLength: 'Setlængde',
  setup: 'Setup',
  notes: 'Noter',
  stage: 'Scene',
  status: 'Status',
  fee: 'Honorar',
  breakeven: 'Breakeven',
  currency: 'Valuta',
  visibility: 'Synlighed',
};
const KEYS = Object.keys(LABELS);
const DATES = ['startDate', 'endDate'];
const AMOUNTS = ['fee', 'breakeven'];
const MAX_TEXT = 2000;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const invalid = (key, problem) => new ApiError(400, `${LABELS[key]} ${problem}`);

// Round-tripping through Date rejects days that do not exist, such as 2026-02-30
function isDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// Text to text, never a float, so an amount is stored exactly as it was sent
function amount(key, text) {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) throw invalid(key, 'skal være et beløb som "17500.00"');
  const [whole, decimals = ''] = text.split('.');
  return `${whole.replace(/^0+(?=\d)/, '')}.${decimals.padEnd(2, '0')}`;
}

function cleanValue(key, raw) {
  if (raw !== null && typeof raw !== 'string') throw invalid(key, 'skal være tekst eller null');
  const text = raw?.trim() || null;
  if (text === null) {
    if (key === 'artist' || key === 'startDate') throw invalid(key, 'mangler');
    return key === 'fee' ? '0.00' : null;
  }
  if (text.length > MAX_TEXT) throw invalid(key, `er for lang (maks ${MAX_TEXT} tegn)`);
  if (key === 'artist' && !/\S - \S/.test(text)) throw invalid(key, 'skal have formen "Navn - Setup"');
  if (DATES.includes(key) && !isDate(text)) throw invalid(key, 'er ikke en gyldig dato (ÅÅÅÅ-MM-DD)');
  return AMOUNTS.includes(key) ? amount(key, text) : text;
}

// before: the show being changed, or undefined for a new one. Returns every field of the show as it will be.
export function applyFields(before, fields) {
  if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) throw new ApiError(400, 'Send et JSON-objekt');
  const unknown = Object.keys(fields).find((key) => !Object.hasOwn(LABELS, key));
  if (unknown) throw new ApiError(400, `Ukendt felt: ${unknown.slice(0, 50)}`);
  const next = Object.fromEntries(
    KEYS.map((key) => [key, before && !(key in fields) ? before[key] : cleanValue(key, fields[key] ?? null)]),
  );
  // No end date is a one-day show, and an end date nobody mentioned follows a start date that passes it
  if (!next.endDate || (!fields.endDate && 'startDate' in fields && next.endDate < next.startDate)) next.endDate = next.startDate;
  if (next.endDate < next.startDate) throw new ApiError(400, 'Slut Dato er før Start Dato');
  return next;
}

export const diff = (before, after) =>
  KEYS.filter((key) => before[key] !== after[key]).map((key) => ({ field: key, from: before[key], to: after[key] }));
