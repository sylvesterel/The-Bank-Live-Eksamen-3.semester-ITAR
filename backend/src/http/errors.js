export class HttpError extends Error {
  // blockers: what is missing before a step can be approved, in Danish (ErrorWithBlockers)
  constructor(status, code, message, blockers) {
    super(message);
    this.status = status;
    this.code = code;
    this.blockers = blockers;
  }
}

// For callers whose only unique constraint a request can hit is the one the message names
export const rethrowConflict = (message) => (err) => {
  if (err.code === '23505') throw new HttpError(409, 'conflict', message);
  throw err;
};

// Messages for errors from the validator and body parser, whose own texts leak schema details
const KNOWN = {
  400: ['bad_request', 'Ugyldigt input'],
  413: ['bad_request', 'Ugyldigt input'],
  415: ['bad_request', 'Filtypen understøttes ikke'],
  401: ['unauthorized', 'Du er ikke logget ind'],
  403: ['forbidden', 'Du har ikke adgang'],
  404: ['not_found', 'Findes ikke'],
  405: ['not_found', 'Findes ikke'],
  409: ['conflict', 'Konflikt'],
  410: ['gone', 'Findes ikke længere'],
  429: ['too_many_requests', 'For mange forsøg. Prøv igen senere.'],
  502: ['systemone_unavailable', 'SystemOne svarer ikke. Prøv igen.'],
};

export function notFoundApi(req, res, next) {
  next(new HttpError(404, 'not_found', 'Findes ikke'));
}

// eslint-disable-next-line no-unused-vars -- Express spots error handlers by their four arguments
export function errorHandler(err, req, res, next) {
  const known = KNOWN[err.status];
  if (!known) {
    console.error(err);
    return res.status(500).json({ error: { code: 'internal', message: 'Der skete en fejl' } });
  }
  const [code, message] = known;
  res.status(err.status).json({
    error: err instanceof HttpError
      ? { code: err.code, message: err.message, ...(err.blockers && { blockers: err.blockers }) }
      : { code, message },
  });
}
