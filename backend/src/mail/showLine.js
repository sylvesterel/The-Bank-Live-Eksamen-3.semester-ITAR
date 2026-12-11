import { toldTags } from '../shows/changeTags.js';
import { FIELDS } from '../shows/fields.js';
import { C, cell, esc, LABEL, muted, table } from './layout.js';

// One show's fields as mail text for freelancers and production, so the text and the HTML part always show
// the same. Never the fee.
function showFields({ startDate, endDate, timeText, venue, city, relation }) {
  const date = FIELDS.start_date.display(startDate) + (endDate && endDate !== startDate ? `–${FIELDS.end_date.display(endDate)}` : '');
  return { date, time: timeText && `kl. ${timeText}`, venue, city, relation };
}

// marked: the shows a freelancer is asked about, each new to them (changes null) or asked again because it changed,
// with its first mark (shows/changeTags.js) and one short line per changed field (shows/fields.js changeLines)
const EMPTY = '–';
const markOf = (show) => toldTags(show.changes)[0];

export function showLine(show, marked = false) {
  const { date, time, venue, city, relation } = showFields(show);
  const line = `- ${marked ? `${markOf(show).label.toUpperCase()}: ` : ''}${[date, time, venue, city].filter(Boolean).join(', ')}${relation ? ` (${relation})` : ''}`;
  const changes = (marked && show.changes) || [];
  return [line, ...changes.map(({ label, from, to }) => `  ${label}: ${from ?? EMPTY} → ${to ?? EMPTY}`)].join('\n');
}

// Changed stands out in ink, new is quiet in mint, as the app's marks; text, not only colour
const NEW = `background:${C.mint};color:${C.ink}`;
const CHANGED = `background:${C.ink};color:${C.paper}`;
const mark = ({ key, label }) =>
  `<br><span style="${LABEL};${key === 'new' ? NEW : CHANGED};display:inline-block;margin-top:6px;padding:2px 5px;letter-spacing:.06em">${esc(label)}</span>`;
const changeHtml = ({ label, from, to }) =>
  `<br>${muted(`${esc(label)}: <s>${esc(from ?? EMPTY)}</s>`)} &rarr; <strong>${esc(to ?? EMPTY)}</strong>`;

// Date and time beside the place, two columns that still read on a phone
export function showTable(shows, marked = false) {
  return table(
    ['Dato', 'Sted'],
    shows.map((show) => {
      const { date, time, venue, city, relation } = showFields(show);
      const where = [venue && `<strong>${esc(venue)}</strong>`, city && esc(city)].filter(Boolean).join(', ') || muted('Uden venue');
      const changes = (marked && show.changes) || [];
      return `<tr>${cell(`${esc(date)}${time ? `<br>${muted(esc(time))}` : ''}${marked ? mark(markOf(show)) : ''}`, 'white-space:nowrap;width:120px')}${cell(
        `${where}${relation ? `<br>${muted(esc(relation))}` : ''}${changes.map(changeHtml).join('')}`,
      )}</tr>`;
    }),
  );
}
