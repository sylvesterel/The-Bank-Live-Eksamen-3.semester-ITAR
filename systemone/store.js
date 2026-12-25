import { ApiError, applyFields, diff } from './shows.js';

const FIRST_ID = 1001;
const numberOf = (id) => Number(/^S1-(\d+)$/.exec(id)?.[1] ?? 0);

// In memory on purpose: a restart puts the demo back to its starting point.
// onChange(event, show, changes) runs after every real change; changes are only given for an update.
export function createStore(seed, onChange) {
  const shows = new Map();
  // Never reused, so the id of a deleted show cannot come to mean another one
  let nextNumber = Math.max(FIRST_ID, ...seed.map((show) => numberOf(show.id) + 1));

  function put(id, fields) {
    const show = Object.freeze({ id, ...fields, updatedAt: new Date().toISOString() });
    shows.set(id, show);
    return show;
  }
  const newId = () => `S1-${nextNumber++}`;

  function get(id) {
    const show = shows.get(id);
    if (!show) throw new ApiError(404, 'Showet findes ikke');
    return show;
  }

  // updatedAt is SystemOne's own, so a seeded show gets a new one
  // eslint-disable-next-line no-unused-vars -- taken out of the fields
  for (const { id, updatedAt, ...fields } of seed) put(id ?? newId(), applyFields(undefined, fields));

  return {
    list: () => [...shows.values()],
    get,
    create(fields) {
      // Checked first, so a refused show uses no id
      const next = applyFields(undefined, fields);
      const show = put(newId(), next);
      onChange('show.created', show);
      return show;
    },
    update(id, fields) {
      const before = get(id);
      const next = applyFields(before, fields);
      const changes = diff(before, next);
      // Saving the same values again is not a change, so nobody is told
      if (changes.length === 0) return before;
      const show = put(id, next);
      onChange('show.updated', show, changes);
      return show;
    },
    remove(id) {
      const show = get(id);
      shows.delete(id);
      onChange('show.deleted', show);
    },
  };
}
