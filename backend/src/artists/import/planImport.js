import { createHash } from 'node:crypto';
import { getPool } from '../../db/pool.js';
import * as artists from '../../repositories/artists.js';
import * as setups from '../../repositories/setups.js';
import * as users from '../../repositories/users.js';
import { parseRows } from './parseRows.js';
import { readTable } from './readTable.js';

// Code-point order, so preview and apply sort identically regardless of locale
const byKeys =
  (...keys) =>
  (a, b) => {
    for (const k of keys) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
    return 0;
  };
const sorted = (values) => [...new Set(values)].sort();
const pair = (a, b) => `${a}\0${b}`;

function rejectRows(input, userByEmail, systemoneByPair, errors) {
  return input.filter((r) => {
    let message;
    if (userByEmail.get(r.email)?.kind === 'employee') message = 'Mailen tilhører en medarbejder';
    else if ((systemoneByPair.get(pair(r.artistName, r.setupName)) ?? r.systemoneName) !== r.systemoneName) {
      message = 'Setuppet findes allerede under et andet SystemOne-navn';
    }
    if (message) errors.push({ row: r.row, message });
    return !message;
  });
}

function freelancerChanges(rows, userByEmail) {
  const people = new Map(rows.map((r) => [r.email, r]));
  const created = [];
  const updated = [];
  for (const { name, email, phone } of people.values()) {
    const current = userByEmail.get(email);
    if (!current) {
      created.push({ name, email, phone });
      continue;
    }
    const diff = { email };
    if (current.name !== name) diff.name = { from: current.name, to: name };
    if (current.phone !== phone) diff.phone = { from: current.phone, to: phone };
    if (diff.name || diff.phone) updated.push(diff);
  }
  return { newFreelancers: created.sort(byKeys('email')), updatedFreelancers: updated.sort(byKeys('email')) };
}

// FR-036: only setups in the file lose members, and nothing is ever deleted besides memberships
function memberChanges(rows, setupByName, members) {
  const systemoneById = new Map([...setupByName.values()].map((s) => [s.id, s.systemoneName]));
  const current = new Map(members.map((m) => [pair(systemoneById.get(m.setupId), m.email), m]));
  const added = [];
  const changed = [];
  for (const { systemoneName, email, name, relation } of rows) {
    const item = { systemoneName, email, name, relation };
    const existing = current.get(pair(systemoneName, email));
    if (!existing) added.push(item);
    else if (existing.relation !== relation) changed.push({ ...item, fromRelation: existing.relation });
  }
  const inFile = new Set(rows.map((r) => pair(r.systemoneName, r.email)));
  const removed = [...current]
    .filter(([key]) => !inFile.has(key))
    .map(([, m]) => ({ systemoneName: systemoneById.get(m.setupId), email: m.email, name: m.name, relation: m.relation }));
  const order = byKeys('systemoneName', 'email');
  return { addedMembers: added.sort(order), changedRelations: changed.sort(order), removedMembers: removed.sort(order) };
}

// Reads only, so the preview never changes data
export async function planImport(client, input) {
  const artistNames = sorted(input.map((r) => r.artistName));
  const knownArtists = new Set((await artists.findByNames(client, artistNames)).map((a) => a.name));
  const existingSetups = await setups.findByArtistNames(client, artistNames);
  const setupByName = new Map(existingSetups.map((s) => [s.systemoneName, s]));
  const systemoneByPair = new Map(existingSetups.map((s) => [pair(s.artistName, s.name), s.systemoneName]));
  const found = await users.findByEmails(client, sorted(input.map((r) => r.email)));
  const userByEmail = new Map(found.map((u) => [u.email, u]));

  const errors = [];
  const rows = rejectRows(input, userByEmail, systemoneByPair, errors);
  const setupIds = sorted(rows.map((r) => setupByName.get(r.systemoneName)?.id).filter(Boolean));
  const members = await setups.membersOf(client, setupIds);

  const changes = {
    newArtists: sorted(rows.map((r) => r.artistName)).filter((name) => !knownArtists.has(name)),
    newSetups: sorted(rows.map((r) => r.systemoneName)).filter((name) => !setupByName.has(name)),
    ...freelancerChanges(rows, userByEmail),
    ...memberChanges(rows, setupByName, members),
  };
  const summary = Object.fromEntries(Object.entries(changes).map(([key, list]) => [key, list.length]));
  return { summary, changes, errors };
}

// Every list in the plan is sorted and keys are built in a fixed order, so the JSON is canonical
export const tokenFor = (plan) => createHash('sha256').update(JSON.stringify(plan)).digest('hex');

// Shared by preview and apply, so apply compares against exactly what the preview showed
export async function readPlan(client, buffer) {
  const { rows, errors } = parseRows(await readTable(buffer));
  const plan = await planImport(client, rows);
  plan.errors = [...errors, ...plan.errors].sort(byKeys('row', 'message'));
  return { token: tokenFor(plan), ...plan };
}

export const previewImport = (buffer) => readPlan(getPool(), buffer);
