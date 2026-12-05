import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchShows } from '../src/shows/import/matchShows.js';

const TODAY = '2030-01-01';
const BASE = {
  artistName: 'Testartist',
  setup: 'Testartist - Band',
  start_date: '2030-06-01',
  venue: 'Heden Live',
  city: 'Herning',
  time_text: '20.00',
};
const row = (n, values = {}) => ({ row: n, ...BASE, ...values });
const show = (id, values = {}) => ({ id, presence: 'present', ...BASE, ...values });

const ids = ({ pairs, possible, unmatchedRows, unmatchedShows }) => ({
  pairs: pairs.map((p) => [p.row.row, p.show.id]),
  possible: possible.map((p) => [p.row.row, p.candidates.map((s) => s.id)]),
  unmatchedRows: unmatchedRows.map((r) => r.row),
  unmatchedShows: unmatchedShows.map((s) => s.id),
});

// Every case also runs with rows and shows in reverse, since FR-008 forbids order from mattering
function match(rows, shows, today = TODAY) {
  const result = ids(matchShows(rows, shows, today));
  assert.deepEqual(ids(matchShows([...rows].reverse(), [...shows].reverse(), today)), result);
  return result;
}

test('samme show uændret parres i trin 1', () => {
  assert.deepEqual(match([row(2)], [show(1)]), { pairs: [[2, 1]], possible: [], unmatchedRows: [], unmatchedShows: [] });
});

test('flyttet dato parres på 3 af 4', () => {
  assert.deepEqual(match([row(2, { start_date: '2030-06-03', time_text: 'TBC' })], [show(1)]).pairs, [[2, 1]]);
});

test('samme setup samme dag på to venues giver hvert sit par', () => {
  const rows = [row(2, { venue: 'Trekanten', city: 'Aarhus' }), row(3)];
  const shows = [show(1), show(2, { venue: 'Trekanten', city: 'Aarhus' })];
  assert.deepEqual(match(rows, shows).pairs, [[2, 2], [3, 1]]);
});

test('Vega i marts (fortid) parres ikke med Vega i november', () => {
  const result = match(
    [row(2, { venue: 'Vega', city: 'København', start_date: '2030-11-10' })],
    [show(1, { venue: 'Vega', city: 'København', start_date: '2030-03-10' })],
    '2030-05-01',
  );
  assert.deepEqual(result, { pairs: [], possible: [], unmatchedRows: [2], unmatchedShows: [1] });
});

test('10/3 og 10/4 på samme venue, hvor 10/4 flyttes til 12/4', () => {
  const rows = [row(2, { start_date: '2030-04-12' }), row(3, { start_date: '2030-03-10' })];
  const shows = [show(1, { start_date: '2030-03-10' }), show(2, { start_date: '2030-04-10' })];
  assert.deepEqual(match(rows, shows), { pairs: [[2, 2], [3, 1]], possible: [], unmatchedRows: [], unmatchedShows: [] });
});

test('samme setup, dag og venue skelnes på tidspunktet', () => {
  const rows = [row(2, { time_text: '15.00' }), row(3, { time_text: '20.00' })];
  const shows = [show(1, { time_text: '20.00' }), show(2, { time_text: '14.00' })];
  assert.deepEqual(match(rows, shows).pairs, [[2, 2], [3, 1]]);
});

test('to lige gode rækker til ét show bliver begge mulige match', () => {
  assert.deepEqual(match([row(2), row(3)], [show(1)]), {
    pairs: [],
    possible: [[2, [1]], [3, [1]]],
    unmatchedRows: [],
    unmatchedShows: [1],
  });
});

test('dato og venue ændret i samme by er et muligt match', () => {
  const result = match([row(2, { start_date: '2030-06-05', venue: 'Fermaten' })], [show(1)]);
  assert.deepEqual(result.possible, [[2, [1]]]);
  assert.deepEqual(result.pairs, []);
});

test('et aflyst show matches igen', () => {
  assert.deepEqual(match([row(2)], [show(1, { presence: 'cancelled' })]).pairs, [[2, 1]]);
});

test('et show matches aldrig af to rækker', () => {
  const result = match([row(2), row(3, { start_date: '2030-06-02' })], [show(1)]);
  assert.deepEqual(result.pairs, [[2, 1]]);
  assert.deepEqual(result.unmatchedRows, [3]);
});

test('kun samme artist kan matches', () => {
  const result = match([row(2, { artistName: 'Anden', setup: 'Anden - Band' })], [show(1)]);
  assert.deepEqual(result, { pairs: [], possible: [], unmatchedRows: [2], unmatchedShows: [1] });
});
