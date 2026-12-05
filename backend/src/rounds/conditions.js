import { CHECKUP_WORKDAYS, CORRECTIONS_WORKDAYS, dueAfter, ROUND_WORKDAYS } from '../config/tasks.js';

// The six steps of BPMN TO-BE in their fixed order (FR-032). Pure: everything comes from counts the
// repositories read, so the rules are in one place and stored only as who approved what and when.
// byButton: approved with "Godkend trin"; steps 1 and 4 are approved by the import and "Send til agenter".
export const STEPS = [
  { key: 'upload', label: 'Upload udtræk', next: 'Upload ugens udtræk fra SystemOne', byButton: false },
  { key: 'review', label: 'Gennemgå ændringer', next: 'Gennemgå ændringerne artist for artist', byButton: true },
  { key: 'corrections', label: 'Ret i SystemOne', next: 'Ret rettelserne i SystemOne', byButton: true },
  { key: 'send', label: 'Send til agenter', next: 'Send til agenterne', byButton: false },
  { key: 'checkups', label: 'Agenternes tjek-up', next: 'Følg agenternes tjek-up', byButton: true },
  { key: 'agentCorrections', label: 'Agentrettelser i SystemOne', next: 'Ret agenternes rettelser i SystemOne', byButton: true },
];

// The active step as the short lists show it (tasks, history), so no client repeats the labels
export function stepRef(key) {
  const i = STEPS.findIndex((s) => s.key === key);
  return { key, label: STEPS[i].label, number: i + 1, of: STEPS.length };
}

// The round's own sends decide before anything else. Open corrections hold no artist back: they stand
// on the show from the start, and SystemOne is fixed in parallel (constitution I, v3.0.0).
function stateOf(a) {
  if (a.sent && !a.unchecked) return a.releasedAt ? 'released' : 'checked';
  if (a.unchecked) return 'sent';
  if (a.pending) return 'pending';
  return 'approved';
}

// Which of rounds.artists' kind counts an artist's state shows: the work that state stands for
const STAGE = { pending: 'pending', approved: 'approved', sent: 'sent', checked: 'sent', released: 'sent' };

const iso = (date) => date?.toISOString() ?? null;
const earliest = (dates) => dates.filter(Boolean).sort((a, b) => a - b)[0] ?? null;

// One short sentence per reason, so ten artists are one line, not ten. Names only while they fit.
export function artistsBlocker(artists, text) {
  if (!artists.length) return [];
  const who = artists.length === 1 ? '1 artist' : `${artists.length} artister`;
  const names = artists.length <= 3 ? `: ${artists.map((a) => a.name).join(', ')}` : '';
  return [`${who} ${text}${names}`];
}

function conditions(artists, agentCorrections, hasCoordinator) {
  const pending = artistsBlocker(artists.filter((a) => a.state === 'pending'), 'mangler gennemgang');
  const unchecked = artistsBlocker(artists.filter((a) => a.state === 'sent'), 'mangler agentens tjek-up');
  const { count } = agentCorrections;
  const open = count ? [`${count} ${count === 1 ? 'agentrettelse' : 'agentrettelser'} mangler i SystemOne`] : [];
  return {
    upload: ['Upload et udtræk fra SystemOne'],
    review: pending,
    corrections: pending,
    send: hasCoordinator ? [] : ['Vælg ansvarlig koordinator'],
    checkups: unchecked,
    // Step 5's condition must still hold: a rejected agent correction sends a change back (H3)
    agentCorrections: [...unchecked, ...open],
  };
}

function deadlines(round, artists, agentCorrections) {
  const { approvals } = round;
  // Never overdue from the start: a round opened late in the week gets one workday (FR-029)
  const roundDue = new Date(Math.max(
    dueAfter(new Date(`${round.weekStart}T12:00:00Z`), ROUND_WORKDAYS),
    dueAfter(round.openedAt, ROUND_WORKDAYS),
  ));
  const checkups = earliest(artists.map((a) => a.checkupDueAt))
    ?? (approvals.send.at ? dueAfter(approvals.send.at, CHECKUP_WORKDAYS) : null);
  const oldest = agentCorrections.oldestCreatedAt ?? approvals.checkups.at;
  return {
    upload: roundDue,
    review: roundDue,
    corrections: roundDue,
    send: roundDue,
    checkups,
    agentCorrections: oldest ? dueAfter(oldest, CORRECTIONS_WORKDAYS) : null,
  };
}

// counts: per artist from rounds.artists; agentCorrections: the round's open ones
export function evaluate({ round, artists: counts, agentCorrections, assignee, hasCoordinator, now }) {
  const open = round.outcome === null;
  const artists = counts.map((a) => {
    const checkupDueAt = a.oldestSentAt ? dueAfter(a.oldestSentAt, CHECKUP_WORKDAYS) : null;
    return { ...a, state: stateOf(a), checkupDueAt };
  });
  const blockersOf = conditions(artists, agentCorrections, hasCoordinator);
  const due = deadlines(round, artists, agentCorrections);
  const activeIndex = open ? STEPS.findIndex((s) => !round.approvals[s.key].at) : -1;

  const shown = artists.map((a) => ({
    artistId: a.artistId,
    name: a.name,
    state: a.state,
    // Before sending, the coordinator's corrections hold the artist; after, the agent's are the work
    counts: { ...a.kinds[STAGE[a.state]], corrections: STAGE[a.state] === 'sent' ? a.agentCorrections : a.coordinatorCorrections },
    agent: a.agent,
    releasedAt: iso(a.releasedAt),
    releasedBy: a.releasedBy,
    checkupDueAt: iso(a.checkupDueAt),
    checkupOverdue: a.checkupDueAt !== null && now > a.checkupDueAt,
  }));
  // Step 3 may be approved with corrections not yet fixed in SystemOne: they go on in the task "Ret i
  // SystemOne", which the coordinator confirms first
  const unfixed = artistsBlocker(shown.filter((a) => a.counts.corrections > 0), 'har rettelser, der ikke er rettet i SystemOne');

  const steps = STEPS.map(({ key, label, byButton }, i) => {
    const { at, by } = round.approvals[key];
    const status = at ? 'done' : i === activeIndex ? 'active' : 'locked';
    let blockers = [];
    if (status === 'active') blockers = blockersOf[key];
    else if (status === 'locked' && open) blockers = [`Godkend først "${STEPS[i - 1].label}"`];
    const dueAt = due[key];
    return {
      key,
      label,
      status,
      approvedBy: by,
      approvedAt: iso(at),
      byButton,
      canApprove: status === 'active' && !blockers.length,
      blockers,
      confirm: status === 'active' && key === 'corrections' ? unfixed : [],
      dueAt: iso(dueAt),
      overdue: status !== 'done' && open && dueAt !== null && now > dueAt,
    };
  });

  return {
    id: round.id,
    weekStart: round.weekStart,
    openedAt: iso(round.openedAt),
    outcome: round.outcome,
    closedAt: iso(round.closedAt),
    closedBy: round.closedBy,
    assignee,
    next: open ? STEPS[activeIndex].next : null,
    steps,
    artists: shown,
  };
}
