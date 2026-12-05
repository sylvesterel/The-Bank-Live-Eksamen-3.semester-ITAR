import pg from 'pg';
import { getConfig } from '../config/env.js';

// bigint ids stay far below 2^53, so Number is exact and the API returns numbers, not strings
pg.types.setTypeParser(20, Number);

let pool;

export function getPool() {
  pool ??= new pg.Pool({ connectionString: getConfig().databaseUrl });
  return pool;
}

export function query(text, params) {
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
