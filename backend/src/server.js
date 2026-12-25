import { createApp } from './app.js';
import { ensureInitialAdmin } from './bootstrap/initialAdmin.js';
import { getConfig } from './config/env.js';
import { migrate } from './db/migrate.js';
import { startRoundTimer } from './rounds/timer.js';

try {
  const config = getConfig();
  await migrate();
  await ensureInitialAdmin(config);
  createApp(config).listen(config.port);
  startRoundTimer();
} catch (err) {
  console.error(`Backend kunne ikke starte: ${err.message}`);
  process.exit(1);
}
