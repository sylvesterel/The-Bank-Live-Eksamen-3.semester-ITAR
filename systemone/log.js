const MAX_ENTRIES = 200;

// What the demo page shows, newest first. Holds no headers or bodies, so no key or signature can end up in it.
export function createLog() {
  const entries = [];
  let nextId = 1;
  return {
    entries,
    // Returns the entry, since a webhook's status is updated as its delivery goes on
    add(fields) {
      const entry = { id: nextId++, at: new Date().toISOString(), ...fields };
      entries.unshift(entry);
      if (entries.length > MAX_ENTRIES) entries.pop();
      return entry;
    },
  };
}

export const showInLog = ({ id, artist, startDate, venue }) => ({ id, artist, startDate, venue });
