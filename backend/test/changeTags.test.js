import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeTags } from '../src/shows/changeTags.js';

// 006 FR-005: the marks are derived from the changes, never set by hand
const keys = (changes) => changeTags(changes).map((t) => t.key);
const time = (from, to) => [{ field: 'time_text', from, to }];

test('mærkerne afledes af ændringerne', () => {
  assert.deepEqual(changeTags(null), [{ key: 'new', label: 'Ny dato' }]);
  assert.deepEqual(keys([{ kind: 'new', field: null }]), ['new']);
  assert.deepEqual(changeTags([{ field: 'start_date', from: '2027-06-01', to: '2027-06-02' }]), [{ key: 'day', label: 'Ændret dag' }]);
  assert.deepEqual(changeTags(time('TBA', '20:00')), [{ key: 'timeConfirmed', label: 'Bekræftet tid' }]);
  assert.deepEqual(keys(time('', '20.00')), ['timeConfirmed']);
  assert.deepEqual(keys(time(null, 'kl. 20:00')), ['timeConfirmed']);
  assert.deepEqual(changeTags(time('19:00', '20:00')), [{ key: 'time', label: 'Ændret tid' }]);
  assert.deepEqual(keys([{ kind: 'changed', field: 'venue', from: 'A', to: 'B' }]), ['changed']);
  assert.deepEqual(keys([{ field: 'end_date', from: '2027-06-01', to: '2027-06-02' }]), ['changed']);
  // A show moved a day has both dates changed; the end date is part of the changed day
  assert.deepEqual(keys([{ field: 'start_date', from: '2027-06-01', to: '2027-06-02' }, { field: 'end_date', from: '2027-06-01', to: '2027-06-02' }]), ['day']);
  assert.deepEqual(changeTags([{ kind: 'missing', field: null }]), [{ key: 'missing', label: 'Mangler' }]);
  assert.deepEqual(changeTags([{ kind: 'returned', field: null }]), [{ key: 'returned', label: 'Tilbage' }]);
});

test('to mærker på én gang, i fast rækkefølge og uden dubletter', () => {
  const changes = [
    { field: 'venue', from: 'A', to: 'B' },
    ...time('TBA', '20:00'),
    { field: 'city', from: 'A', to: 'B' },
    { field: 'start_date', from: '2027-06-01', to: '2027-06-02' },
  ];
  assert.deepEqual(keys(changes), ['day', 'timeConfirmed', 'changed']);
});
