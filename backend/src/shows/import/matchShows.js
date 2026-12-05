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
