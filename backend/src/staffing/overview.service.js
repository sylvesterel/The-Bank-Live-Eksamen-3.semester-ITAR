import { localToday } from '../config/tasks.js';
import { getPool } from '../db/pool.js';
import * as overview from '../repositories/staffingOverview.js';
import { toShow } from './staffing.service.js';

// The menu's "Bemanding": per artist, how many shows wait in each state and how the active freelancers answered.
// Counted from the same toShow as the artist's page, so the two never disagree.
export async function counts(now = new Date(), client = getPool()) {
  const artists = new Map();
  for (const { artistId, artistName, production, ...row } of await overview.counts(client, localToday(now))) {
    const show = toShow(row, now);
    if (!artists.has(artistId)) {
      artists.set(artistId, {
        id: artistId,
        name: artistName,
        production,
        nextDate: show.startDate,
        shows: { approve: 0, send: 0, replace: 0, sent: 0 },
        answers: { unsent: 0, awaiting: 0, accepted: 0, declined: 0, assumed: 0 },
      });
    }
    const artist = artists.get(artistId);
    artist.shows[show.state] += 1;
    for (const m of show.members) artist.answers[m.state] += 1;
  }
  return [...artists.values()];
}

// FR-006: the answer matrix. Before production a show has no staffing state, as on the show page.
export async function shows({ from, ...filter }, now = new Date()) {
  const { items, total } = await overview.shows(getPool(), { ...filter, from: from ?? localToday(now) });
  return {
    items: items.map((row) => {
      const { id, artistId, artistName, setupName, startDate, endDate, timeText, venue, city, productionAt, state, production, members } = toShow(row, now);
      return { id, artistId, artistName, setupName, startDate, endDate, timeText, venue, city, productionAt, state: productionAt ? state : null, production,
        // Only what the matrix shows: no mail or phone on a list across every artist (constitution III)
        members: members.map(({ freelancerId, name, relation, isActive, state: answer, dueAt, reason, answeredAt, alsoOn }) =>
          ({ freelancerId, name, relation, isActive, state: answer, dueAt, reason, answeredAt, alsoOn })) };
    }),
    total,
  };
}
