import { localToday } from '../../config/tasks.js';
import { getPool } from '../../db/pool.js';
import { byKeys, sorted, tokenFor } from '../../import/table.js';
import * as artists from '../../repositories/artists.js';
import * as setups from '../../repositories/setups.js';
import * as showChanges from '../../repositories/showChanges.js';
import * as shows from '../../repositories/shows.js';
import { importState, requireManual } from '../../rounds/rounds.service.js';
import { correctPairs, openCorrections } from './applyCorrections.js';
import { matchShows } from './matchShows.js';
import { readShowRows } from './readShowRows.js';
import { describe, rowRef, showRef, summarize } from './showDiff.js';

const MISSING_WARNING_SHARE = 0.1;
const CASE_IN_FILE = 'Navnet står i filen med forskellige store og små bogstaver';

const lowerGroups = (names) => {
  const groups = new Map();
  for (const name of names) groups.set(name.toLowerCase(), (groups.get(name.toLowerCase()) ?? new Set()).add(name));
  return groups;
};

// FR-004: a name that differs only in case would become a duplicate artist or setup
async function rejectCaseClashes(client, input, errors) {
  const systemoneNames = sorted(input.map((r) => r.setup));
  const artistNames = sorted(input.map((r) => r.artistName));
  const foundSetups = await setups.findBySystemoneNames(client, systemoneNames);
  const foundArtists = await artists.findByNamesInsensitive(client, artistNames);
  const setupIds = new Map(foundSetups.map((s) => [s.systemoneName, s.id]));
  // Setups and artists apart, since an artist name may itself contain " - "
  const clash = (known, inFile) => (name) => {
    const variants = known.get(name.toLowerCase());
    if (variants && !variants.has(name)) return `"${name}" findes allerede som "${[...variants].join('", "')}"`;
    return inFile.get(name.toLowerCase()).size > 1 ? CASE_IN_FILE : null;
  };
  const setupClash = clash(lowerGroups(foundSetups.map((s) => s.systemoneName)), lowerGroups(systemoneNames));
  const artistClash = clash(lowerGroups(foundArtists.map((a) => a.name)), lowerGroups(artistNames));
  const rows = input.filter((r) => {
    const message = setupClash(r.setup) ?? artistClash(r.artistName);
    if (message) errors.push({ row: r.row, systemoneId: r.systemoneId, message });
    return !message;
  });
  return { rows, setupIds };
}

// Coming shows that SystemOne no longer has; a cancelled or already missing one is not news
export const missingOf = (unmatched, today) => unmatched.filter((s) => s.start_date >= today && s.presence === 'present');

const manyMissing = (missing, coming) => coming > 0 && missing.length > coming * MISSING_WARNING_SHARE;

function groupByShow(pending) {
  const groups = new Map();
  for (const change of pending) groups.set(change.showId, [...(groups.get(change.showId) ?? []), change]);
  return groups;
}

// The plan for rows from a file or from SystemOne's API; match pairs them with the shows. Reads only, so the preview
// never changes data. `work` carries what apply needs and is not part of the token or the response.
export async function planShows(client, read, { today, match: matchRows }) {
  const errors = [...read.errors];
  const { rows, setupIds } = await rejectCaseClashes(client, read.rows, errors);

  const candidates = await shows.candidatesForArtists(
    client,
    sorted(rows.map((r) => r.artistName)),
    sorted(rows.map((r) => r.start_date)),
    today,
    [...rows, ...errors].map((r) => r.systemoneId).filter(Boolean),
  );
  const match = matchRows(rows, candidates, today, errors.map((e) => e.systemoneId));
  const coming = missingOf(candidates, today).length;
  const possibleShows = new Set(match.possible.flatMap((p) => p.candidates));
  const touched = [...match.pairs.map((p) => p.show), ...possibleShows].map((s) => s.id);
  const pendingByShow = groupByShow(await showChanges.pendingFor(client, touched));
  const openByShow = await openCorrections(client, touched);
  // A possible match's candidates are only missing if the coordinator picks "new" (see apply)
  const missing = missingOf(match.unmatchedShows.filter((s) => !possibleShows.has(s)), today);
  const newSetups = sorted(rows.map((r) => r.setup)).filter((name) => !setupIds.has(name));

  const pairs = correctPairs(match.pairs, openByShow);
  const changes = describe({ pairs, newRows: match.unmatchedRows, missing }, pendingByShow, newSetups);
  const possible = match.possible.map((p) => ({ ...rowRef(p.row), candidates: p.candidates.map(showRef) }));
  const plan = {
    summary: summarize(changes, possible.length),
    changes,
    possible,
    warnings: manyMissing(missing, coming)
      ? [`${missing.length} af ${coming} kommende shows mangler i udtrækket. Tjek, at udtrækket er fuldt, før du godkender importen.`]
      : [],
    errors: errors.sort(byKeys('row', 'message')),
  };
  // A correction that changes between preview and apply can change the outcome without changing
  // the plan's text, so the token covers the open corrections too
  const token = tokenFor({ ...plan, corrections: [...openByShow.values()].flat() });
  return { token, ...plan, work: { match, pendingByShow, openByShow, setupIds, newSetups, today, coming } };
}

export async function readShowPlan(client, buffer, today = localToday()) {
  return planShows(client, await readShowRows(buffer), { today, match: matchShows });
}

// round is not in the token: apply checks the lock again under the import lock
export async function previewShowImport(buffer) {
  await requireManual(getPool());
  const plan = await readShowPlan(getPool(), buffer);
  delete plan.work;
  return { ...plan, round: await importState(getPool()) };
}
