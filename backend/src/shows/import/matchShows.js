// Rows and shows carry the field keys of fields.js plus artistName; a row has `row`, a show `id`.
// Venue and city compare as people type them; setup and dates compare exactly (FR-007).
const norm = (value) => (value ?? '').trim().toLowerCase();
const sameParams = (row, show) =>
  (row.setup === show.setup) +
  (row.start_date === show.start_date) +
  (norm(row.venue) === norm(show.venue)) +
  (norm(row.city) === norm(show.city));

const STAGES = [
  (n, row, show) => n === 4 && norm(row.time_text) === norm(show.time_text),
  (n) => n === 4,
  // >= so a tie of 4 left over from stage 2 still blocks a weaker row from taking the show
  (n) => n >= 3,
];
const POSSIBLE = 2;

// A past show only counts when the row has its date, since the extract holds only coming shows
const eligible = (today) => (row, show) =>
  row.artistName === show.artistName && (show.start_date >= today || show.start_date === row.start_date);

// Rows from SystemOne's API carry its id, so a linked show is the same show however much of it changed. The rest are
// matched like a file's rows the first time they meet. Nobody is there to choose between possible matches, so such a
// row is a new show. unread: the ids of the rows that could not be read.
export function matchLinked(rows, shows, today, unread) {
  const linked = new Map(shows.filter((s) => s.systemoneId).map((s) => [s.systemoneId, s]));
  const isLinked = (row) => linked.has(row.systemoneId);
  // One that is over and was never here has nothing left to approve
  const unlinkedRows = rows.filter((r) => !isLinked(r) && r.end_date >= today);
  const rest = matchShows(unlinkedRows, shows.filter((s) => !s.systemoneId), today);

  // An unread row is still in SystemOne, so its show is not missing. Without a link it could be any of the unlinked.
  const read = new Set(rows.map((r) => r.systemoneId));
  const unlinkedAreSafe = unread.every((id) => linked.has(id));
  const gone = [...linked.values()].filter((s) => !read.has(s.systemoneId) && !unread.includes(s.systemoneId));
  return {
    pairs: [...rows.filter(isLinked).map((row) => ({ row, show: linked.get(row.systemoneId) })), ...rest.pairs],
    possible: [],
    unmatchedRows: [...rest.unmatchedRows, ...rest.possible.map((p) => p.row)],
    unmatchedShows: [...gone, ...(unlinkedAreSafe ? rest.unmatchedShows : [])],
  };
}

// Pure, so the same input gives the same plan in preview and apply (FR-008)
export function matchShows(rows, shows, today) {
  const isEligible = eligible(today);
  const scores = new Map(rows.map((r) => [r, shows.filter((s) => isEligible(r, s)).map((s) => [s, sameParams(r, s)])]));
  const pairedRows = new Set();
  const pairedShows = new Set();
  const pairs = [];

  // A pair needs the row and the show to point only at each other. Taking "the first good one"
  // instead would let the order of the file decide which show a row gets.
  for (const stage of STAGES) {
    const rowOptions = new Map();
    const showOptions = new Map();
    for (const [row, scored] of scores) {
      if (pairedRows.has(row)) continue;
      for (const [show, n] of scored) {
        if (pairedShows.has(show) || !stage(n, row, show)) continue;
        rowOptions.set(row, [...(rowOptions.get(row) ?? []), show]);
        showOptions.set(show, [...(showOptions.get(show) ?? []), row]);
      }
    }
    const found = [...rowOptions].filter(([, [show, ...more]]) => !more.length && showOptions.get(show).length === 1);
    for (const [row, [show]] of found) {
      pairs.push({ row, show });
      pairedRows.add(row);
      pairedShows.add(show);
    }
  }

  const possible = [];
  const unmatchedRows = [];
  for (const [row, scored] of scores) {
    if (pairedRows.has(row)) continue;
    const candidates = scored.filter(([s, n]) => !pairedShows.has(s) && n >= POSSIBLE).map(([s]) => s);
    if (candidates.length) possible.push({ row, candidates: candidates.sort((a, b) => a.id - b.id) });
    else unmatchedRows.push(row);
  }
  const byRow = (a, b) => a.row.row - b.row.row;
  return {
    pairs: pairs.sort(byRow),
    possible: possible.sort(byRow),
    unmatchedRows: unmatchedRows.sort((a, b) => a.row - b.row),
    unmatchedShows: shows.filter((s) => !pairedShows.has(s)).sort((a, b) => a.id - b.id),
  };
}
