// Tests truncate tables, so they must never be able to reach the development database
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL skal pege på en database, hvis navn ender på _test');
}
process.env.DATABASE_URL = url;
process.env.AUTH_DEV_LOGIN = 'true';
