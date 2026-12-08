import { FIELDS } from '../shows/fields.js';
import { cell, esc, muted, table } from './layout.js';

// One show's fields as mail text for freelancers and production, so the text and the HTML part always show
// the same. Never the fee.
function showFields({ startDate, endDate, timeText, venue, city, relation }) {
  const date = FIELDS.start_date.display(startDate) + (endDate && endDate !== startDate ? `–${FIELDS.end_date.display(endDate)}` : '');
  return { date, time: timeText && `kl. ${timeText}`, venue, city, relation };
}

// A show asked again carries changes (shows/fields.js changeLines): what differs from what the freelancer got last
const EMPTY = '–';
const changeText = ({ label, from, to }) => `${label}: ${from ?? EMPTY} → ${to ?? EMPTY}`;

export function showLine(show) {
  const { date, time, venue, city, relation } = showFields(show);
  const line = `- ${[date, time, venue, city].filter(Boolean).join(', ')}${relation ? ` (${relation})` : ''}`;
  return [line, ...(show.changes ?? []).map((c) => `  Ændret: ${changeText(c)}`)].join('\n');
}

const changeHtml = ({ label, from, to }) =>
  `<br><strong>Ændret:</strong> ${esc(label)}: ${muted(`<s>${esc(from ?? EMPTY)}</s>`)} &rarr; <strong>${esc(to ?? EMPTY)}</strong>`;

// Date and time beside the place, two columns that still read on a phone
export function showTable(shows) {
  return table(
    ['Dato', 'Sted'],
    shows.map((show) => {
      const { date, time, venue, city, relation } = showFields(show);
      const where = [venue && `<strong>${esc(venue)}</strong>`, city && esc(city)].filter(Boolean).join(', ') || muted('Uden venue');
      return `<tr>${cell(`${esc(date)}${time ? `<br>${muted(esc(time))}` : ''}`, 'white-space:nowrap;width:120px')}${cell(
        `${where}${relation ? `<br>${muted(esc(relation))}` : ''}${(show.changes ?? []).map(changeHtml).join('')}`,
      )}</tr>`;
    }),
  );
}
