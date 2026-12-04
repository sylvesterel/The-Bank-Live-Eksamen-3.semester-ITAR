import { getPool } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';

export function list() {
  return artists.list(getPool());
}

export async function detail(id) {
  const artist = await artists.findDetail(getPool(), id);
  if (!artist) throw new HttpError(404, 'not_found', 'Artisten findes ikke');
  return artist;
}
