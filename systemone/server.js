import { fileURLToPath } from 'node:url';
import { createSystemOne } from './app.js';
import { readShows } from './seed.js';

const TOURPLAN = fileURLToPath(new URL('../baseline/tourplan.xlsx', import.meta.url));

try {
  const { PORT, SYSTEMONE_API_KEY, SYSTEMONE_WEBHOOK_URL, SYSTEMONE_WEBHOOK_SECRET } = process.env;
  const { app, store } = createSystemOne({
    apiKey: SYSTEMONE_API_KEY,
    webhookUrl: SYSTEMONE_WEBHOOK_URL || null,
    webhookSecret: SYSTEMONE_WEBHOOK_SECRET,
    shows: await readShows(TOURPLAN),
  });
  app.listen(PORT, () => console.log(`Falsk SystemOne på port ${PORT} med ${store.list().length} shows`));
} catch (err) {
  console.error(`Det falske SystemOne kunne ikke starte: ${err.message}`);
  process.exit(1);
}
