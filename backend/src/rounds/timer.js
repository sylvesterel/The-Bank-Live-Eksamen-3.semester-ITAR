import { setTimeout as sleep } from 'node:timers/promises';
import { openDue } from './automatic.service.js';

const INTERVAL_MS = 60_000;

// One look at a time, so a slow SystemOne never has two at once
export async function startRoundTimer() {
  for (;;) {
    await openDue().catch((err) => console.error('Den automatiske runde kunne ikke åbnes', err));
    await sleep(INTERVAL_MS);
  }
}
