import { HttpError } from '../http/errors.js';

const SEPARATOR = ' - ';

// FR-030: split at the last separator, since artist names may contain " - " themselves.
// Used by both manual creation and import, so the rule lives here only.
export function parseSystemoneName(raw) {
  const systemoneName = raw.trim();
  const at = systemoneName.lastIndexOf(SEPARATOR);
  const artistName = systemoneName.slice(0, Math.max(at, 0)).trim();
  const setupName = systemoneName.slice(at + SEPARATOR.length).trim();
  if (at < 0 || !artistName || !setupName) {
    throw new HttpError(400, 'bad_request', 'Navnet skal have formen "Artist - Setup"');
  }
  // Same limits as the CHECKs in 002_artists.sql, so the import cannot hit them as a 500
  if (systemoneName.length > 300 || artistName.length > 200 || setupName.length > 200) {
    throw new HttpError(400, 'bad_request', 'Navnet er for langt');
  }
  return { systemoneName, artistName, setupName };
}
