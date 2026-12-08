import { parseSystemoneName } from '../artists/systemoneName.js';

// parse(text) → { value } | { error } gives the normalized value stored on the show and in corrections.
// display(value) gives the text stored in show_change, so equal values always give equal text.

const YMD = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const DMY = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/;
// Excel's serial day 0; a cell without a date format reaches us as this count of days
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

// Round-tripping through Date rejects days that do not exist, such as 31.2
function isoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date.toISOString().slice(0, 10) : null;
}

function readDate(text) {
  if (/^\d+$/.test(text)) {
    const serial = Number(text);
    return serial >= 20000 && serial <= 80000 ? new Date(EXCEL_EPOCH + serial * DAY_MS).toISOString().slice(0, 10) : null;
  }
  const ymd = YMD.exec(text);
  if (ymd) return isoDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
  const dmy = DMY.exec(text);
  return dmy ? isoDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1])) : null;
}

const dateType =
  ({ required }) =>
  (label) => ({
    parse(raw) {
      const text = raw.trim();
      if (!text) return required ? { error: `${label} mangler` } : { value: null };
      const value = readDate(text);
      return value ? { value } : { error: `${label} er ikke en gyldig dato` };
    },
    display: (value) => (value ? value.split('-').reverse().join('.') : ''),
  });

// Danish thousands only when the dots group exactly three digits, so a decimal point from an Excel
// number ("42500.5") is not taken for one.
// ponytail: an Excel number with exactly three decimals ("1.125") reads as thousands; such amounts
// do not occur in SystemOne. Pass raw cell types to the parser if they ever do.
const DANISH = /^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+(,\d+)?$/;
const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

// Text to text, never a float (constitution III)
const amountType =
  ({ empty }) =>
  (label) => ({
    parse(raw) {
      const text = raw.trim();
      if (!text) return { value: empty };
      const plain = DANISH.test(text) ? text.replaceAll('.', '').replace(',', '.') : text;
      if (!AMOUNT.test(plain)) return { error: `${label} skal være et beløb på 0 eller mere` };
      const [whole, decimals = ''] = plain.split('.');
      return { value: `${whole.replace(/^0+(?=\d)/, '')}.${decimals.padEnd(2, '0')}` };
    },
    display(value) {
      if (value === null) return '';
      const [whole, decimals] = value.split('.');
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return decimals === '00' ? grouped : `${grouped},${decimals}`;
    },
  });

// Limits match the CHECKs in 003_shows.sql, so a long cell is an invalid row instead of a 500
const textType = (max) => (label) => ({
  parse(raw) {
    const value = raw.trim();
    if (!value) return { value: null };
    return value.length > max ? { error: `${label} er for lang (maks ${max} tegn)` } : { value };
  },
  display: (value) => value ?? '',
});

const setupType = (label) => ({
  parse(raw) {
    if (!raw.trim()) return { error: `${label} mangler` };
    try {
      return { value: parseSystemoneName(raw).systemoneName };
    } catch (err) {
      return { error: `${label}: ${err.message}` };
    }
  },
  display: (value) => value ?? '',
});

// The show stores the setup's id; the setup field's value is its SystemOne name, as in the file. The labels
// are the ones frontend/src/showFields.js shows, so a field has one name everywhere.
const DEFINITIONS = [
  ['setup', 'setup_id', 'Artist', 'Artist og setup', setupType],
  ['venue', 'venue', 'Venue', 'Venue', textType(300)],
  ['city', 'city', 'By', 'By', textType(200)],
  ['start_date', 'start_date', 'Start Dato', 'Startdato', dateType({ required: true })],
  // Empty means a one-day show; the import sets it to the start date
  ['end_date', 'end_date', 'Slut Dato', 'Slutdato', dateType({ required: false })],
  ['time_text', 'time_text', 'Tidspunkt', 'Tidspunkt', textType(200)],
  ['set_length', 'set_length', 'Setlængde', 'Setlængde', textType(200)],
  ['setup_text', 'setup_text', 'Setup', 'Setup-tekst', textType(200)],
  ['notes', 'notes', 'Noter', 'Noter', textType(2000)],
  ['stage', 'stage', 'Scene', 'Scene', textType(2000)],
  ['systemone_status', 'systemone_status', 'Status', 'Status', textType(100)],
  ['fee', 'fee', 'Honorar', 'Honorar', amountType({ empty: '0.00' })],
  ['breakeven', 'breakeven', 'Breakeven', 'Breakeven', amountType({ empty: null })],
  ['currency', 'currency', 'Valuta', 'Valuta', textType(10)],
  ['visibility', 'visibility', 'Synlighed', 'Synlighed', textType(50)],
];

export const FIELDS = Object.fromEntries(
  DEFINITIONS.map(([key, column, header, label, type]) => [key, { key, column, header, label, ...type(label) }]),
);

// Same list as show_field in 003_shows.sql and ShowFieldKey in openapi.yaml; change all three together
export const FIELD_KEYS = Object.keys(FIELDS);

// A stored value as display text; null stays null, since an empty value is not a correction
export const displayValue = (field, value) => (value === null ? null : FIELDS[field].display(value));

// What changed since a freelancer was last asked (show_freelancer.changes), as the mail and their pages show it,
// in the fields' order. null stays null: the show is new to them.
export const changeLines = (changes) =>
  changes
    ?.map(({ field, from, to }) => ({ field, label: FIELDS[field].label, from: displayValue(field, from), to: displayValue(field, to) }))
    .sort((x, y) => FIELD_KEYS.indexOf(x.field) - FIELD_KEYS.indexOf(y.field)) ?? null;
