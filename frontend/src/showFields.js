import { feeText } from './format.js';

const dmy = (date) => date?.split('-').reverse().join('.');
// Som SystemOne skriver beløb, så teksten kan gemmes uændret igen; 0 er et beløb, null er tomt.
const amount = (value) => (value == null ? '' : Number(value) === 0 ? '0' : feeText(value));

// Samme fire grupper som showsiden, så et felt står samme sted, uanset hvor showet rettes. Felternes navne er
// de samme som label fra backend/src/shows/fields.js, som ændringer og rettelser kommer med.
// optional er felter, som kun showdetaljen har; listen (tourplanen) har dem ikke.
export const fieldGroups = [
  {
    title: 'Hvornår og hvor',
    fields: [
      { key: 'start_date', label: 'Startdato', value: (s) => dmy(s.startDate) },
      { key: 'end_date', label: 'Slutdato', value: (s) => dmy(s.endDate) },
      { key: 'time_text', label: 'Tidspunkt', value: (s) => s.timeText },
      { key: 'venue', label: 'Venue', value: (s) => s.venue },
      { key: 'city', label: 'By', value: (s) => s.city },
      { key: 'stage', label: 'Scene', value: (s) => s.stage },
    ],
  },
  {
    title: 'Optræden',
    fields: [
      { key: 'setup', label: 'Artist og setup', value: (s) => s.systemoneName },
      { key: 'set_length', label: 'Setlængde', value: (s) => s.setLength },
      { key: 'setup_text', label: 'Setup-tekst', value: (s) => s.setupText },
    ],
  },
  {
    title: 'Økonomi',
    fields: [
      { key: 'fee', label: 'Honorar', value: (s) => amount(s.fee) },
      { key: 'breakeven', label: 'Breakeven', value: (s) => amount(s.breakeven), optional: 'breakeven' },
      { key: 'currency', label: 'Valuta', value: (s) => s.currency, optional: 'currency' },
    ],
  },
  {
    title: 'SystemOne',
    fields: [
      { key: 'systemone_status', label: 'Status', value: (s) => s.systemoneStatus },
      { key: 'visibility', label: 'Synlighed', value: (s) => s.visibility, optional: 'visibility' },
      { key: 'notes', label: 'Noter', value: (s) => s.notes },
    ],
  },
];

// Ændringernes slags (show_change.kind, importens grupper) og alle de tekster, de vises med: mærket, gruppens
// titel, antallet ("1 ny", "2 nye") og, for dem der gælder hele showet, sætningen.
export const changeKinds = {
  new: { badge: 'Ny', title: 'Nye shows', one: 'ny', many: 'nye', text: 'Nyt show i SystemOne' },
  changed: { badge: 'Ændret', title: 'Ændrede shows', one: 'ændret', many: 'ændrede' },
  missing: { badge: 'Mangler', title: 'Mangler i SystemOne', one: 'mangler', many: 'mangler', text: 'Findes ikke længere i SystemOne' },
  returned: { badge: 'Tilbage', title: 'Tilbage i SystemOne', one: 'tilbage', many: 'tilbage', text: 'Tilbage i SystemOne' },
};

// Ændringer, der gælder hele showet og derfor ikke hører til et felt.
export const showChangeText = Object.fromEntries(
  Object.entries(changeKinds)
    .filter(([, kind]) => kind.text)
    .map(([key, kind]) => [key, kind.text]),
);

// Showlisternes perioder (Shows og en freelancers shows). Kommende er standard, fordi det er dem, der arbejdes med;
// tidligere kommer nyeste først fra serveren (004 FR-009).
export const periods = [
  { id: 'coming', label: 'Kommende', word: 'kommende ' },
  { id: 'past', label: 'Tidligere', word: 'tidligere ' },
  { id: 'all', label: 'Alle', word: '' },
];
