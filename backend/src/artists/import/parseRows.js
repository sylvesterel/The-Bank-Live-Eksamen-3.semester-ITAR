import { HttpError } from '../../http/errors.js';
import { normalizeEmail } from '../../users/email.js';
import { parseSystemoneName } from '../systemoneName.js';

const COLUMNS = { systemone: 'Artist', name: 'Navn', email: 'Email', phone: 'Telefon', relation: 'Relation' };

// The file bypasses the validator, so these repeat the limits of Name, Email, Phone and Relation
// in openapi.yaml. The mail check is only a shape check; the database needs no more than that.
const PHONE = /^\+?[0-9 ]{6,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX = { name: 200, email: 254, relation: 100 };

function columnIndexes(header) {
  const lower = header.map((cell) => cell.toLowerCase());
  const index = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, label]) => [key, lower.indexOf(label.toLowerCase())]),
  );
  const missing = Object.keys(COLUMNS).filter((key) => index[key] < 0);
  if (missing.length) {
    const noun = missing.length > 1 ? 'kolonnerne' : 'kolonnen';
    throw new HttpError(400, 'bad_request', `Filen mangler ${noun} ${missing.map((k) => COLUMNS[k]).join(', ')}`);
  }
  return index;
}

function validate(get) {
  const problems = [];
  let names;
  try {
    names = parseSystemoneName(get('systemone'));
  } catch (err) {
    problems.push(err.message);
  }
  const email = normalizeEmail(get('email'));
  const [name, phone, relation] = [get('name'), get('phone'), get('relation')];
  if (!name || name.length > MAX.name) problems.push('Navn mangler eller er for langt');
  if (!EMAIL.test(email) || email.length > MAX.email) problems.push(email ? 'Ugyldig mail' : 'Mail mangler');
  if (!PHONE.test(phone)) problems.push('Ugyldigt telefonnummer');
  if (!relation || relation.length > MAX.relation) problems.push('Relation mangler eller er for lang');
  return { problems, row: { ...names, name, email, phone, relation } };
}

// Every row of a conflicting group is flagged, since the file does not say which one is right
function dropConflicts(rows, keyOf, valueOf, message, errors) {
  const values = new Map();
  for (const r of rows) values.set(keyOf(r), (values.get(keyOf(r)) ?? new Set()).add(valueOf(r)));
  return rows.filter((r) => {
    const ok = values.get(keyOf(r)).size === 1;
    if (!ok) errors.push({ row: r.row, message });
    return ok;
  });
}

// Row numbers count the header as row 1, like Excel does
export function parseRows(table) {
  const [header, ...body] = table;
  const index = columnIndexes(header);
  const errors = [];
  let rows = [];
  body.forEach((cells, i) => {
    if (cells.every((cell) => cell === '')) return;
    const { problems, row } = validate((key) => cells[index[key]] ?? '');
    if (problems.length) errors.push({ row: i + 2, message: problems.join('. ') });
    else rows.push({ row: i + 2, ...row });
  });

  rows = dropConflicts(
    rows,
    (r) => r.email,
    (r) => `${r.name}\0${r.phone}`,
    'Samme mail står med forskellige navne eller telefonnumre',
    errors,
  );
  rows = dropConflicts(
    rows,
    (r) => `${r.systemoneName}\0${r.email}`,
    (r) => r.relation,
    'Samme person står i setuppet med forskellige relationer',
    errors,
  );
  rows = dropConflicts(
    rows,
    (r) => `${r.artistName}\0${r.setupName}`,
    (r) => r.systemoneName,
    'Setuppet står med forskellige SystemOne-navne',
    errors,
  );
  const seen = new Set();
  rows = rows.filter((r) => !seen.has(`${r.systemoneName}\0${r.email}`) && seen.add(`${r.systemoneName}\0${r.email}`));
  return { rows, errors };
}
