import { parseSystemoneName } from '../../artists/systemoneName.js';
import { changeTags } from '../changeTags.js';
import { FIELD_KEYS, FIELDS } from '../fields.js';

// Row and ShowRef in openapi.yaml: the same few fields, so the page can show both alike. The names are
// split here, so the page never repeats the rule of parseSystemoneName.
function ref(item) {
  const { artistName, setupName } = parseSystemoneName(item.setup);
  return {
    systemoneName: item.setup,
    artistName,
    setupName,
    startDate: item.start_date,
    endDate: item.end_date,
    timeText: item.time_text,
    venue: item.venue,
    city: item.city,
    fee: item.fee,
  };
}
export const rowRef = (row) => ({ row: row.row, ...ref(row) });
export const showRef = (show) => ({ id: show.id, ...ref(show), sendExcluded: show.sendExcluded });

// Compared as display text, which is what show_change stores. pending is the show's changes the
// agent has not approved. A pending "new" or "returned" covers the whole show, so field changes go
// into it instead of their own rows (FR-014); a cancelled show that is matched becomes "returned".
// A quiet field takes the new value without a change of its own (applyCorrections.js).
export function diffPair(row, show, pending = [], quiet = []) {
  const absorbedBy =
    show.presence === 'cancelled' ? 'returned' : (['new', 'returned'].find((k) => pending.some((c) => c.kind === k)) ?? null);
  const oldValues = new Map(pending.filter((c) => c.kind === 'changed').map((c) => [c.field, c.oldValue]));
  const diffs = [];
  for (const key of FIELD_KEYS) {
    const { label, display } = FIELDS[key];
    const [from, to] = [display(show[key]), display(row[key])];
    // Back at the last approved value: the pending change goes away instead of being shown
    const revert = !absorbedBy && oldValues.get(key) === to;
    if (from !== to) diffs.push({ field: key, label, from, to, revert, quiet: quiet.includes(key) });
  }
  return { diffs, absorbedBy };
}

// Each item carries the marks the app shows (006 FR-005) and, for a matched row, the start date it gets, so the
// preview's period filter places a moved show by its new date
export function describe({ pairs, newRows, missing }, pendingByShow, newSetups) {
  const changed = [];
  const returned = [];
  for (const { row, show, quiet } of [...pairs].sort((a, b) => a.row.row - b.row.row)) {
    if (show.presence === 'cancelled') {
      returned.push({ row: row.row, show: showRef(show), startDate: row.start_date, tags: changeTags([{ kind: 'returned' }]) });
      continue;
    }
    const fields = diffPair(row, show, pendingByShow.get(show.id), quiet)
      .diffs.filter((d) => !d.revert && !d.quiet)
      .map(({ field, label, from, to }) => ({ field, label, from, to }));
    if (fields.length) changed.push({ row: row.row, showId: show.id, show: showRef(show), fields, startDate: row.start_date, tags: changeTags(fields) });
  }
  return {
    new: [...newRows].sort((a, b) => a.row - b.row).map((r) => ({ ...rowRef(r), tags: changeTags(null) })),
    changed,
    missing: [...missing].sort((a, b) => a.id - b.id).map((s) => ({ ...showRef(s), tags: changeTags([{ kind: 'missing' }]) })),
    returned,
    newSetups,
  };
}

export const summarize = (changes, possible) => ({
  new: changes.new.length,
  changed: changes.changed.length,
  missing: changes.missing.length,
  returned: changes.returned.length,
  possible,
  newSetups: changes.newSetups.length,
});
