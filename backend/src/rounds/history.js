import * as corrections from '../repositories/corrections.js';
import * as staffing from '../repositories/staffing.js';
import { toShow } from '../staffing/staffing.service.js';

// FR-004: how the week went. The timeline comes from the round's own columns and its artists' times, so nothing is
// stored twice. The artists are as at closing (FR-003), the staffing answers as they are now.

const KINDS = ['new', 'changed', 'missing', 'returned'];

// movedIn: the artists moved in sent on in an earlier round (rounds.artists)
function timeline(round, shown, movedIn) {
  const entries = [
    { at: shown.openedAt, by: round.openedBy, kind: 'opened' },
    // Step 7 is approved by closing the round as done, which the closing entry tells
    ...shown.steps.filter((s) => s.approvedAt && s.key !== 'production')
      .map((s) => ({ at: s.approvedAt, by: s.approvedBy, kind: 'step', step: s.key })),
    ...shown.artists.flatMap((a) => {
      const artist = { id: a.artistId, name: a.name };
      // An artist moved in from an earlier round was sent on there, and that round's history tells it
      const sentOnHere = a.releasedAt && !movedIn.has(a.artistId);
      return [
        sentOnHere && { at: a.releasedAt, by: a.releasedBy, kind: 'released', artist },
        a.productionAt && { at: a.productionAt, by: a.productionBy, kind: 'production', artist },
      ].filter(Boolean);
    }),
  ];
  if (round.outcome) entries.push({ at: shown.closedAt, by: round.closedBy, kind: 'closed', outcome: round.outcome, note: round.note });
  return entries.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function totals(shown, agentCorrections) {
  return {
    artists: shown.artists.length,
    changes: Object.fromEntries(KINDS.map((k) => [k, shown.artists.reduce((n, a) => n + a.counts[k], 0)])),
    agentCorrections,
    checkupsOverdue: shown.artists.filter((a) => a.checkupOverdue).length,
  };
}

// Counted from the staffing's own toShow, so the history and the staffing page never disagree
async function shows(client, artists, now) {
  const ids = [...new Set(artists.flatMap((a) => a.showIds))];
  return (await staffing.byIds(client, ids)).map((row) => {
    const show = toShow(row, now);
    const answers = { unsent: 0, awaiting: 0, accepted: 0, declined: 0, assumed: 0 };
    for (const m of show.members) if (m.isActive) answers[m.state] += 1;
    return {
      id: show.id,
      artistId: show.artistId,
      startDate: show.startDate,
      endDate: show.endDate,
      timeText: show.timeText,
      venue: show.venue,
      city: show.city,
      cancelled: show.cancelled,
      state: show.productionAt ? show.state : null,
      answers,
    };
  });
}

// data is the round's contents (rounds.service), shown the view evaluated from it
export async function history(client, round, data, shown, now) {
  const agentCorrections = round.automatic ? await corrections.countInRound(client, round.id) : data.agentCorrections.count;
  return {
    timeline: timeline(round, shown, new Set(data.artists.filter((a) => a.movedIn).map((a) => a.artistId))),
    totals: totals(shown, agentCorrections),
    shows: await shows(client, data.artists, now),
  };
}
