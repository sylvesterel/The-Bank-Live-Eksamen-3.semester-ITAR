import { readFile } from 'node:fs/promises';
import { readSheet } from 'read-excel-file/node';
import { LABELS } from './shows.js';

// Excel's serial day 0; a cell without a date format is a count of days from here
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

// A date cell arrives at UTC midnight, so its UTC parts are the calendar date that was typed
function cellText(key, cell) {
  const isSerial = (key === 'startDate' || key === 'endDate') && typeof cell === 'number';
  const value = isSerial ? new Date(EXCEL_EPOCH + cell * DAY_MS) : cell;
  return value instanceof Date ? value.toISOString().slice(0, 10) : value === null ? null : String(value);
}

// The rows of a SystemOne extract as show fields; the store checks them and gives each an id by its place in the file
export async function readShows(path) {
  const [header, ...rows] = await readSheet(await readFile(path));
  const columns = Object.entries(LABELS).map(([key, label]) => {
    const at = header.indexOf(label);
    if (at < 0) throw new Error(`Kolonnen ${label} mangler i ${path}`);
    return [key, at];
  });
  return rows
    .filter((row) => row.some((cell) => cell !== null))
    .map((row) => Object.fromEntries(columns.map(([key, at]) => [key, cellText(key, row[at])])));
}
