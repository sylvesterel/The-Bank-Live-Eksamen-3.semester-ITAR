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

// Frister er tidspunkter, ikke datoer, så de vises i browserens tidszone (brugerne sidder i Danmark).
const dueOptions = { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' };
const dueFormat = new Intl.DateTimeFormat('da-DK', dueOptions);

export const dueText = (at) => dueFormat.format(new Date(at));

// I historikken kan et tidspunkt ligge år tilbage, så året står med
const yearFormat = new Intl.DateTimeFormat('da-DK', { ...dueOptions, year: 'numeric' });
export const atText = (at) => yearFormat.format(new Date(at));

// Listeform "Lør 22.08"; året står i månedsgruppen over rækken.
const shortWeekdayFormat = new Intl.DateTimeFormat('da-DK', { weekday: 'short', timeZone: 'UTC' });
export function shortDate(start, end) {
  const [, m, d] = start.split('-');
  if (isRange(start, end)) {
    const [, m2, d2] = end.split('-');
    return `${d}.${m}–${d2}.${m2}`;
  }
  const day = shortWeekdayFormat.format(utc(start)).replace('.', '');
  return `${day[0].toUpperCase()}${day.slice(1)} ${d}.${m}`;
}

const monthFormat = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monthText = (date) => monthFormat.format(utc(date));

// Venue og by kan hver især mangle i SystemOne; en tom del udelades i stedet for at stå som "null".
export const place = (show) => [show.venue, show.city].filter(Boolean).join(', ');

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Den, der gjorde noget, kan være slettet siden; teksten står i stedet for navnet.
export const who = (user) => user?.name ?? 'en slettet bruger';
