import { button, layout, paragraph } from './layout.js';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Internal mail to the coordinator when an automatic round opens; the link needs a normal login
export function roundMail({ changes, shows, artists }, link) {
  const waiting = changes
    ? `Der er ${count(changes, 'ændring', 'ændringer')} fra SystemOne på ${count(shows, 'show', 'shows')} hos ${count(artists, 'artist', 'artister')}, som venter på din godkendelse.`
    : 'Der er artister fra en tidligere runde, som venter på din godkendelse.';
  const next = 'Når du har godkendt runden, går den til agenterne.';
  return {
    subject: 'Runden er klar til godkendelse',
    text: `${waiting} ${next}\n\nSe og godkend den her: ${link}`,
    html: layout({ title: 'Runden er klar', body: [paragraph(`${waiting} ${next}`), button(link, 'Se og godkend')].join('\n') }),
  };
}
