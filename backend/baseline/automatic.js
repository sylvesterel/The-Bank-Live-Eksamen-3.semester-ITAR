import { setTimeout as sleep } from 'node:timers/promises';
import { getPool, query } from '../src/db/pool.js';
import { update } from '../src/settings/settings.service.js';

// The defence's starting point (make forsvar), after the baseline: automatic turned on by the administrator through the
// real service, which links the shows to SystemOne's. Both hold the same tour plan, so nothing may have changed.
const TRIES = 20;

const { rows: [admin] } = await query(
  `SELECT u.id FROM employee e JOIN role r ON r.id = e.role_id JOIN app_user u ON u.id = e.user_id
   WHERE r.key = 'admin' AND u.is_active ORDER BY u.id LIMIT 1`,
);

// The fake SystemOne has just been restarted and may need a moment
async function turnOn(tries = TRIES) {
  try {
    return await update(admin.id, { automatic: true, roundIntervalWeeks: 2 });
  } catch (err) {
    if (err.status !== 502 || tries === 1) throw err;
    await sleep(500);
    return turnOn(tries - 1);
  }
}

const { summary, upToDate } = await turnOn();
const { rows: [{ linked, problem }] } = await query(
  'SELECT (SELECT count(*)::int FROM show WHERE systemone_id IS NOT NULL) AS linked, systemone_problem AS problem FROM app_setting',
);
await getPool().end();
if (!upToDate || problem) {
  console.error('SystemOne og baseline er ikke ens:', summary, problem);
  process.exit(1);
}
console.log(`Automatisk drift er slået til: ${linked} shows er knyttet til SystemOne, og intet er ændret`);
