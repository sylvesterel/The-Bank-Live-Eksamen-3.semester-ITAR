import { createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { getConfig } from '../config/env.js';
import { HttpError } from '../http/errors.js';

const raw = express.raw({ type: () => true, limit: '10kb' });

// The signature is the webhook's login, so it is checked over the bytes as sent, before anything reads them
function verify(req) {
  const { systemone } = getConfig();
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const given = Buffer.from(req.get('X-SystemOne-Signature') ?? '');
  const expected = Buffer.from(`sha256=${createHmac('sha256', systemone?.webhookSecret ?? '').update(body).digest('hex')}`);
  if (!systemone || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new HttpError(401, 'unauthorized', 'Signaturen er forkert');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'bad_request', 'Ugyldigt input');
  }
}

// Mounted before the JSON parser, which would keep only the parsed body
export function signedBody(req, res, next) {
  raw(req, res, (err) => {
    try {
      if (err) throw err;
      req.body = verify(req);
      next();
    } catch (failure) {
      next(failure);
    }
  });
}
