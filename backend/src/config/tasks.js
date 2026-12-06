export const TIME_ZONE = 'Europe/Copenhagen';

// The week's round opens Monday at 07; every deadline is at 16, local time (FR-029, FR-031)
export const ROUND_OPEN_HOUR = 7;
const DEADLINE_HOUR = 16;

// Steps 1-4 are due Tuesday, i.e. one workday after the round's Monday
export const ROUND_WORKDAYS = 1;
export const CORRECTIONS_WORKDAYS = 1;
export const CHECKUP_WORKDAYS = 2;
// A freelancer without an answer by then counts as available (constitution I)
export const ANSWER_WORKDAYS = 3;
export const STAFFING_WORKDAYS = 2;
export const DECLINES_WORKDAYS = 1;

// "Today" for coming shows is the calendar date in Copenhagen, as YYYY-MM-DD
export const localToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);

const offset = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' });

// DEADLINE_HOUR on the date's local calendar day, with that day's UTC offset (summer or winter time)
function atDeadlineHour(date) {
  const day = localToday(date);
  const zone = offset.formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === 'timeZoneName').value;
  const hour = String(DEADLINE_HOUR).padStart(2, '0');
  return new Date(`${day}T${hour}:00:00${zone.slice(3) || 'Z'}`);
}

// Counts local calendar days, so a deadline never moves across a DST change.
// ponytail: only Saturday and Sunday are skipped, so a deadline can land on a Danish holiday (fx
// Easter). Add a holiday table if deadlines need to be exact on those days.
export function dueAfter(date, workdays) {
  const day = new Date(`${localToday(date)}T12:00:00Z`);
  for (let added = 0; added < workdays; ) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() % 6 !== 0) added++;
  }
  return atDeadlineHour(day);
}

// A deadline in a mail, in Danish local time ("fredag 11. december kl. 16.00")
const dueFormat = new Intl.DateTimeFormat('da-DK', {
  timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});
export const dueText = (date) => dueFormat.format(date);
