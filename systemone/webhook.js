import { createHmac, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { showInLog } from './log.js';

// Long enough in all for Back Office to restart during the demo
const RETRY_DELAYS_MS = [1000, 3000, 8000, 20_000];
const TIMEOUT_MS = 10_000;

async function post(url, body, signature) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-SystemOne-Signature': `sha256=${signature}` },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    return { ok: res.ok, result: String(res.status) };
  } catch {
    return { ok: false, result: 'intet svar' };
  }
}

// Returns the store's onChange. The receiver only gets the id and fetches the show itself, so late or repeated
// deliveries do no harm.
export function createWebhook({ url, secret, log, retryDelays = RETRY_DELAYS_MS }) {
  async function deliver(body, entry) {
    // Signed over the exact bytes sent, once, so every retry is the same delivery with the same id
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    for (const delay of [...retryDelays, null]) {
      entry.attempts++;
      const { ok, result } = await post(url, body, signature);
      entry.result = result;
      entry.status = ok ? 'delivered' : delay === null ? 'failed' : 'retrying';
      if (entry.status !== 'retrying') return;
      // unref: a waiting retry must not keep a test run alive
      await sleep(delay, undefined, { ref: false });
    }
  }

  return function onChange(event, show, changes) {
    if (!url) return;
    const body = JSON.stringify({ id: randomUUID(), event, showId: show.id, occurredAt: new Date().toISOString() });
    // After the current request has been answered: Back Office never waits for its own webhook
    setImmediate(() =>
      deliver(body, log.add({ kind: 'webhook', event, show: showInLog(show), changes, status: 'sending', attempts: 0 })),
    );
  };
}
