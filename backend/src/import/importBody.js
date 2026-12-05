import express from 'express';
import { HttpError } from '../http/errors.js';
import { IMPORT_MAX_BYTES, IMPORT_TYPES } from './limits.js';

const raw = express.raw({ type: IMPORT_TYPES, limit: IMPORT_MAX_BYTES });
const TOO_LARGE = `Filen er for stor (maks ${IMPORT_MAX_BYTES / 1024 ** 2} MB)`;

// Mounted before the validator, so the file reaches it as a Buffer. The size message is set here,
// not in the error handler, because the JSON body limit elsewhere has nothing to do with files.
export function importBody(req, res, next) {
  raw(req, res, (err) => next(err?.type === 'entity.too.large' ? new HttpError(413, 'bad_request', TOO_LARGE) : err));
}
