// 006 FR-005: the short marks that say what happened to a show, for the app and the mails alike, so the rule and
// its words live only here. In this order, which is also the order a show shows them.
const LABELS = {
  new: 'Ny dato',
  day: 'Ændret dag',
  timeConfirmed: 'Bekræftet tid',
  time: 'Ændret tid',
  changed: 'Ændret',
  missing: 'Mangler',
  returned: 'Tilbage',
};

// A clock time as SystemOne writes it, "20:00" or "20.00"; "TBA", "Afventer" and empty are not one
const CLOCK = /\b([01]?\d|2[0-3])[:.][0-5]\d\b/;
const isClock = (text) => CLOCK.test(text ?? '');

function keyOf({ kind = 'changed', field, from, to }) {
  if (kind !== 'changed') return kind;
  if (field === 'start_date') return 'day';
  if (field === 'time_text') return isClock(to) && !isClock(from) ? 'timeConfirmed' : 'time';
  return 'changed';
}

// changes: null for a show new to the reader (show_freelancer.changes), else [{ kind?, field, from, to }]
export function changeTags(changes) {
  const keys = new Set(changes ? changes.map(keyOf) : ['new']);
  return Object.keys(LABELS).filter((key) => keys.has(key)).map((key) => ({ key, label: LABELS[key] }));
}

// A freelancer asked again is told the show changed, even when no field they see did (the setup, say).
// changes as show_freelancer.changes: null is new to them.
export const toldTags = (changes) => changeTags(changes?.length === 0 ? [{}] : changes);
