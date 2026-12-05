import { createHash } from 'node:crypto';
import { HttpError } from '../http/errors.js';

// columns maps a key to its header text; headers match regardless of case, as people type them
export function columnIndexes(header, columns) {
  const lower = header.map((cell) => cell.toLowerCase());
  const index = Object.fromEntries(
    Object.entries(columns).map(([key, label]) => [key, lower.indexOf(label.toLowerCase())]),
  );
  const missing = Object.keys(columns).filter((key) => index[key] < 0);
  if (missing.length) {
    const noun = missing.length > 1 ? 'kolonnerne' : 'kolonnen';
    throw new HttpError(400, 'bad_request', `Filen mangler ${noun} ${missing.map((k) => columns[k]).join(', ')}`);
  }
  return index;
}

// Code-point order, so preview and apply sort identically regardless of locale
export const byKeys =
  (...keys) =>
  (a, b) => {
    for (const k of keys) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
    return 0;
  };
export const sorted = (values) => [...new Set(values)].sort();

// Every list in a plan is sorted and keys are built in a fixed order, so the JSON is canonical
export const tokenFor = (plan) => createHash('sha256').update(JSON.stringify(plan)).digest('hex');
