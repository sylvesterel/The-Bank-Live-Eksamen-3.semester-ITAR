import { FIELDS } from '../shows/fields.js';
import { cell, esc, muted, table } from './layout.js';

// One show's fields as mail text for freelancers and production, so the text and the HTML part always show
// the same. Never the fee.
function showFields({ startDate, endDate, timeText, venue, city, relation }) {
  const date = FIELDS.start_date.display(startDate) + (endDate && endDate !== startDate ? `–${FIELDS.end_date.display(endDate)}` : '');
  return { date, time: timeText && `kl. ${timeText}`, venue, city, relation };
}

export function showLine(show) {
  const { date, time, venue, city, relation } = showFields(show);
  return `- ${[date, time, venue, city].filter(Boolean).join(', ')}${relation ? ` (${relation})` : ''}`;
}

// Date and time beside the place, two columns that still read on a phone
export function showTable(shows) {
  return table(
    ['Dato', 'Sted'],
    shows.map((show) => {
      const { date, time, venue, city, relation } = showFields(show);
      const where = [venue && `<strong>${esc(venue)}</strong>`, city && esc(city)].filter(Boolean).join(', ') || muted('Uden venue');
      return `<tr>${cell(`${esc(date)}${time ? `<br>${muted(esc(time))}` : ''}`, 'white-space:nowrap;width:120px')}${cell(
        `${where}${relation ? `<br>${muted(esc(relation))}` : ''}`,
      )}</tr>`;
    }),
  );
}
