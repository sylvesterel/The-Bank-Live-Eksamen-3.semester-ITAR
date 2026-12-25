import { CHECKUP_WORKDAYS, CORRECTIONS_WORKDAYS, dueAfter, ROUND_WORKDAYS } from '../config/tasks.js';

// The steps of BPMN TO-BE in their fixed order (FR-032; step 7 from 003 FR-021). Pure: everything comes from counts the
// repositories read, so the rules are in one place and stored only as who approved what and when.
// byButton: approved with "Godkend trin"; steps 1 and 4 are approved by the import and "Send til agenter".
const STEPS = [
  { key: 'upload', label: 'Upload udtræk', next: 'Upload ugens udtræk fra SystemOne', byButton: false },
  { key: 'review', label: 'Gennemgå ændringer', next: 'Gennemgå ændringerne artist for artist', byButton: true },
  { key: 'corrections', label: 'Ret i SystemOne', next: 'Ret rettelserne i SystemOne', byButton: true },
  { key: 'send', label: 'Send til agenter', next: 'Send til agenterne', byButton: false },
  { key: 'checkups', label: 'Agenternes tjek-up', next: 'Følg agenternes tjek-up', byButton: true },
  { key: 'agentCorrections', label: 'Agentrettelser i SystemOne', next: 'Ret agenternes rettelser i SystemOne', byButton: true },
  { key: 'production', label: 'Send til produktion', next: 'Send artisterne til de produktionsansvarlige', byButton: true },
];

// With SystemOne's API only the decisions are people's: the coordinator's one approval, the agents' and the
// administrators'. auto: the system does the step itself. The keys are the manual ones, so both are stored alike.
const AUTOMATIC_STEPS = [
  { key: 'upload', label: 'Hentet fra SystemOne', next: 'Shows hentes fra SystemOne', auto: true },
  { key: 'send', label: 'Koordinator godkender', next: 'Godkend runden, så den sendes til agenterne', auto: false },
  { key: 'checkups', label: 'Agenter godkender', next: 'Agenterne godkender deres artister', auto: false },
  { key: 'agentCorrections', label: 'Administrator godkender rettelser', next: 'Administrator godkender agenternes rettelser', auto: false },
  { key: 'production', label: 'Send til produktion', next: 'Artisterne sendes til produktion', auto: true },
].map((s) => ({ ...s, byButton: false }));

const stepsOf = (round) => (round.automatic ? AUTOMATIC_STEPS : STEPS);
const activeIndexOf = (round) => (round.outcome === null ? stepsOf(round).findIndex((s) => !round.approvals[s.key].at) : -1);

// The active step as the short lists show it (tasks, history), so no client repeats the labels
export const stepRef = (steps, i) => ({ key: steps[i].key, label: steps[i].label, number: i + 1, of: steps.length });
export const activeStep = (round) => stepRef(stepsOf(round), activeIndexOf(round));

// Changes waiting for the agent decide first, then changes not yet sent in the round (in an active round,
// also when an unresolved round moved checked changes in, 003 FR-023). After the agent, each artist goes on
// alone: sent on, then SystemOne for its open agent corrections, then production (003 FR-021). Open
// corrections hold no artist back for good: they stand on the show already (constitution I, v3.0.0).
function stateOf(a) {
  if (a.unchecked) return 'sent';
  if (a.pending) return 'pending';
  if (a.unsent || !a.sent) return 'approved';
  if (a.productionAt) return 'production';
  if (a.releasedAt) return a.agentCorrections ? 'corrections' : 'ready';
  return 'checked';
}

// Which of rounds.artists' kind counts an artist's state shows: the work that state stands for
const STAGE = { pending: 'pending', approved: 'approved', sent: 'sent', checked: 'sent', corrections: 'sent', ready: 'sent', production: 'sent' };

const iso = (date) => date?.toISOString() ?? null;
const earliest = (dates) => dates.filter(Boolean).sort((a, b) => a - b)[0] ?? null;

// One short sentence per reason, so ten artists are one line, not ten. Names only while they fit.
export function artistsBlocker(artists, text) {
  if (!artists.length) return [];
  const who = artists.length === 1 ? '1 artist' : `${artists.length} artister`;
  const names = artists.length <= 3 ? `: ${artists.map((a) => a.name).join(', ')}` : '';
  return [`${who} ${text}${names}`];
}

function conditions(artists, agentCorrections, hasCoordinator, automatic) {
  const pending = artistsBlocker(artists.filter((a) => a.state === 'pending'), 'mangler gennemgang');
  const unchecked = artistsBlocker(artists.filter((a) => a.state === 'sent'), 'mangler agentens tjek-up');
  const { count } = agentCorrections;
  const open = count ? [`${count} ${count === 1 ? 'agentrettelse' : 'agentrettelser'} ${automatic ? 'venter på en administrator' : 'mangler i SystemOne'}`] : [];
  return {
    upload: ['Upload et udtræk fra SystemOne'],
    review: pending,
    corrections: pending,
    send: hasCoordinator ? [] : ['Vælg ansvarlig koordinator'],
    checkups: unchecked,
    // Step 5's condition must still hold: a rejected agent correction sends a change back (H3)
    agentCorrections: [...unchecked, ...open],
    production: unchecked,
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
    production: approvals.agentCorrections.at ? dueAfter(approvals.agentCorrections.at, CORRECTIONS_WORKDAYS) : null,
  };
}

// counts: per artist from rounds.artists; agentCorrections: the round's open ones; changesVersion: the newest import
// among what the automatic round's coordinator is to approve, null in any other round
export function evaluate({ round, artists: counts, agentCorrections, changesVersion, assignee, hasCoordinator, now }) {
  const open = round.outcome === null;
  const artists = counts.map((a) => {
    const checkupDueAt = a.oldestSentAt ? dueAfter(a.oldestSentAt, CHECKUP_WORKDAYS) : null;
    return { ...a, state: stateOf(a), checkupDueAt };
  });
  const blockersOf = conditions(artists, agentCorrections, hasCoordinator, round.automatic);
  const due = deadlines(round, artists, agentCorrections);
  const activeIndex = activeIndexOf(round);
  const roundSteps = stepsOf(round);

  const shown = artists.map((a) => ({
    artistId: a.artistId,
    name: a.name,
    state: a.state,
    // Before sending, the coordinator's corrections hold the artist; after, the agent's are the work
    counts: { ...a.kinds[STAGE[a.state]], corrections: STAGE[a.state] === 'sent' ? a.agentCorrections : a.coordinatorCorrections },
    // 005 FR-001: the same rule as showChanges' READY, in the round's counts
    ready: a.pending === 0 && a.unsent > 0,
    agent: a.agent,
    checkupBy: a.checkupBy ?? null,
    production: a.production,
    releasedAt: iso(a.releasedAt),
    releasedBy: a.releasedBy,
    productionAt: iso(a.productionAt),
    productionBy: a.productionBy,
    checkupDueAt: iso(a.checkupDueAt),
    checkupOverdue: a.checkupDueAt !== null && now > a.checkupDueAt,
  }));
  // Step 3 may be approved with corrections not yet fixed in SystemOne: they go on in the task "Ret i
  // SystemOne", which the coordinator confirms first
  const unfixed = artistsBlocker(shown.filter((a) => a.counts.corrections > 0), 'har rettelser, der ikke er rettet i SystemOne');

  const steps = roundSteps.map(({ key, label, byButton, auto = false }, i) => {
    const { at, by } = round.approvals[key];
    const status = at ? 'done' : i === activeIndex ? 'active' : 'locked';
    let blockers = [];
    if (status === 'active') blockers = blockersOf[key];
    else if (status === 'locked' && open) blockers = [`Godkend først "${roundSteps[i - 1].label}"`];
    const dueAt = due[key];
    return {
      key,
      label,
      status,
      approvedBy: by,
      approvedAt: iso(at),
      byButton,
      auto,
      canApprove: status === 'active' && !blockers.length,
      blockers,
      confirm: status === 'active' && key === 'corrections' ? unfixed : [],
      dueAt: iso(dueAt),
      overdue: status !== 'done' && open && dueAt !== null && now > dueAt,
    };
  });

  return {
    id: round.id,
    automatic: round.automatic,
    changesVersion,
    weekStart: round.weekStart,
    openedAt: iso(round.openedAt),
    outcome: round.outcome,
    closedAt: iso(round.closedAt),
    closedBy: round.closedBy,
    assignee,
    next: open ? roundSteps[activeIndex].next : null,
    steps,
    artists: shown,
  };
}
