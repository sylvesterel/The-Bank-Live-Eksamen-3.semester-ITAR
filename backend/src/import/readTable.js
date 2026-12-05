import { readSheet } from 'read-excel-file/node';
import { HttpError } from '../http/errors.js';
import { IMPORT_MAX_ROWS } from './limits.js';

const badFile = (message) => new HttpError(400, 'bad_request', message);
const isZip = (buffer) => buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50;

// RFC 4180 with the delimiter guessed from the header, since Danish Excel writes ';'
function parseCsv(text) {
  const header = text.slice(0, text.search(/\r?\n|$/));
  const delimiter = header.split(';').length > header.split(',').length ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[i++];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, field]);
      row = [];
      field = '';
    } else field += c;
  }
  if (quoted) throw badFile('CSV-filen har et anførselstegn, der ikke er lukket');
  if (field !== '' || row.length) rows.push([...row, field]);
  return rows;
}

function decodeUtf8(buffer) {
  try {
    // fatal, so a Windows-1252 export is rejected instead of turning æ, ø and å into garbage.
    // The decoder also drops the UTF-8 BOM that Excel writes.
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw badFile('Filen kan ikke læses. Gem den som .xlsx eller som "CSV UTF-8".');
  }
}

async function readXlsx(buffer) {
  try {
    return await readSheet(buffer);
  } catch {
    throw badFile('Filen kan ikke læses som .xlsx');
  }
}

const text = (cell) => (cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? ''));

// Empty rows inside the table are kept, so row numbers in errors match the file
export async function readTable(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw badFile('Filen er tom');
  const raw = isZip(buffer) ? await readXlsx(buffer) : parseCsv(decodeUtf8(buffer));
  // Excel may type phone numbers as numbers. A formatted date cell arrives as a Date at UTC midnight,
  // so its UTC parts are the calendar date the user typed.
  const table = raw.map((row) => row.map((cell) => text(cell).trim()));
  while (table.length && table.at(-1).every((cell) => cell === '')) table.pop();
  if (table.length === 0) throw badFile('Filen er tom');
  if (table.length - 1 > IMPORT_MAX_ROWS) throw badFile(`Filen har mere end ${IMPORT_MAX_ROWS} rækker`);
  return table;
}
