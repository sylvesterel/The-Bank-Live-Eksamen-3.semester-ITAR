export const TIME_ZONE = 'Europe/Copenhagen';

// The Monday task opens at 07 and is due the next day (Tuesday) at 16, local time
export const MONDAY_TASK_HOUR = 7;
export const MONDAY_DEADLINE_DAYS = 1;
export const MONDAY_DEADLINE_HOUR = 16;

export const REVIEW_WORKDAYS = 1;
export const CORRECTIONS_WORKDAYS = 1;
export const CHECKUP_WORKDAYS = 2;

const weekday = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'short' });
const isWeekend = (date) => ['Sat', 'Sun'].includes(weekday.format(date));

// ponytail: only Saturday and Sunday are skipped, so a deadline can land on a Danish holiday (fx
// Easter), and steps of 24 hours shift the local time by an hour across a DST change. Add a holiday
// table and wall-clock arithmetic if deadlines need to be exact on those days.
export function addWorkdays(date, n) {
  const result = new Date(date);
  for (let added = 0; added < n; ) {
    result.setUTCDate(result.getUTCDate() + 1);
    if (!isWeekend(result)) added++;
  }
  return result;
}

// "Today" for coming shows is the calendar date in Copenhagen, as YYYY-MM-DD
export const localToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
