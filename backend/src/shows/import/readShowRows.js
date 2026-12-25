import { parseSystemoneName } from '../../artists/systemoneName.js';
import { readTable } from '../../import/readTable.js';
import { columnIndexes } from '../../import/table.js';
import { FIELD_KEYS, FIELDS } from '../fields.js';

const COLUMNS = Object.fromEntries(FIELD_KEYS.map((key) => [key, FIELDS[key].header]));

// cell(key) is the field's text, from a file or from SystemOne's API
export function parseRow(cell) {
  const values = {};
  const problems = [];
  for (const key of FIELD_KEYS) {
    const parsed = FIELDS[key].parse(cell(key));
    if ('error' in parsed) problems.push(parsed.error);
    else values[key] = parsed.value;
  }
  if (!problems.length) {
    values.end_date ??= values.start_date;
    if (values.end_date < values.start_date) problems.push('Slutdato er før startdato');
    values.artistName = parseSystemoneName(values.setup).artistName;
  }
  return { values, problems };
}

// The replaceable boundary for show data (constitution I): systemone/client.js returns the same
// { rows, errors }, and nothing after it knows about files.
// Row numbers count the header as row 1, like Excel does.
export async function readShowRows(buffer) {
  const [header, ...body] = await readTable(buffer);
  const index = columnIndexes(header, COLUMNS);
  const rows = [];
  const errors = [];
  body.forEach((cells, i) => {
    if (cells.every((cell) => cell === '')) return;
    const { values, problems } = parseRow((key) => cells[index[key]] ?? '');
    if (problems.length) errors.push({ row: i + 2, message: problems.join('. ') });
    else rows.push({ row: i + 2, ...values });
  });
  return { rows, errors };
}
