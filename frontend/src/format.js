// Datoer kommer som "YYYY-MM-DD" og læses i UTC, så browserens tidszone aldrig flytter
// et show til dagen før.
const utc = (date) => new Date(`${date}T00:00:00Z`);
const weekdayFormat = new Intl.DateTimeFormat('da-DK', { weekday: 'long', timeZone: 'UTC' });

const isRange = (start, end) => Boolean(end) && end !== start;

export function weekday(start, end) {
  if (isRange(start, end)) return 'Flere dage';
  const day = weekdayFormat.format(utc(start));
  return day[0].toUpperCase() + day.slice(1);
}

export function dateText(start, end) {
  const [y, m, d] = start.split('-');
  if (!isRange(start, end)) return `${d}.${m}.${y}`;
  const [y2, m2, d2] = end.split('-');
  return `${d}.${m}${y === y2 ? '' : `.${y}`} – ${d2}.${m2}.${y2}`;
}

// Honorar kommer som tekst ("42500.00") og formateres som tekst, så det aldrig bliver float.
export function feeText(fee) {
  if (fee == null || Number(fee) === 0) return '–';
  const [int, dec = ''] = String(fee).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+$)/g, '.');
  return /^0*$/.test(dec) ? grouped : `${grouped},${dec.padEnd(2, '0')}`;
}
