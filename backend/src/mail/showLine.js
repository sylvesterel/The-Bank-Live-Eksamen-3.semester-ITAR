import { FIELDS } from '../shows/fields.js';

// One show as a mail line for freelancers and production, so both mails read the same. Never the fee.
export function showLine({ startDate, endDate, timeText, venue, city, relation }) {
  const date = FIELDS.start_date.display(startDate) + (endDate && endDate !== startDate ? `–${FIELDS.end_date.display(endDate)}` : '');
  const parts = [date, timeText && `kl. ${timeText}`, venue, city].filter(Boolean).join(', ');
  return `- ${parts}${relation ? ` (${relation})` : ''}`;
}
