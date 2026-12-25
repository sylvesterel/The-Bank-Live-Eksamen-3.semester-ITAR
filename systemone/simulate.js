const TIMES = ['20.30', '19.00', '21.15', '18.45'];
const VENUES = [
  ['VEGA, Store Sal', 'København'],
  ['VoxHall', 'Aarhus'],
  ['Posten', 'Odense'],
  ['Studenterhuset', 'Aalborg'],
  ['Godset', 'Kolding'],
];
const FEE_RISE = 2500;
const NEW_SHOW_DAYS_AHEAD = 10;

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
const addDays = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
const nameOf = (show) => show.artist.slice(0, show.artist.lastIndexOf(' - '));
// The press number picks from the list, skipping the value the show has, so each press gives a new one
const pick = (list, n, isCurrent) => [list[n % list.length], list[(n + 1) % list.length]].find((value) => !isCurrent(value));

// The button "Simulér ændringer": the same presses after a restart always give the same changes
export function createSimulation(store) {
  let presses = 0;

  // An artist does not play twice a day, so a date is moved on to the first free one
  function freeDate(show, date) {
    const taken = store.list().filter((other) => nameOf(other) === nameOf(show));
    let free = date;
    while (taken.some((other) => other.startDate <= free && other.endDate >= free)) free = addDays(free, 1);
    return free;
  }

  const actions = [
    (show, n) => store.update(show.id, { time: pick(TIMES, n, (time) => time === show.time) }),
    // Amounts are whole kroner in the test data, and the decimals are kept as text
    (show) => store.update(show.id, { fee: show.fee.replace(/^\d+/, (kroner) => Number(kroner) + FEE_RISE) }),
    (show) => {
      const startDate = freeDate(show, addDays(show.endDate, 1));
      store.update(show.id, { startDate, endDate: startDate });
    },
    (show, n) => {
      const [venue, city] = pick(VENUES, n, ([name]) => name === show.venue);
      store.update(show.id, { venue, city });
    },
    (show) => store.remove(show.id),
    (show, n) => {
      const [venue, city] = VENUES[(n + 2) % VENUES.length];
      const { artist, setup, setLength, fee, currency, visibility } = show;
      const startDate = freeDate(show, addDays(today(), NEW_SHOW_DAYS_AHEAD + n));
      store.create({ artist, setup, setLength, fee, currency, visibility, venue, city, startDate, time: 'TBC', status: 'Bekræftet' });
    },
  ];

  // Returns how many changes were made: fewer than six when fewer artists have coming shows
  return function simulate() {
    const n = presses++;
    const date = today();
    // A show without a fee is a rehearsal, where a new fee or venue would look odd
    const coming = store.list()
      .filter((show) => show.startDate > date && show.fee !== '0.00')
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
    // By name, so an artist keeps their place in the list when their shows move
    const firsts = [...Map.groupBy(coming, nameOf).values()].map(([first]) => first)
      .sort((a, b) => a.artist.localeCompare(b.artist, 'da'));
    const chosen = actions.slice(0, firsts.length);
    // One step back per press, so an artist meets a new change each time, and the show just made is not the next one
    // cancelled. at() counts a negative place from the end.
    chosen.forEach((action, i) => action(firsts.at((i - n) % firsts.length), n));
    return chosen.length;
  };
}
