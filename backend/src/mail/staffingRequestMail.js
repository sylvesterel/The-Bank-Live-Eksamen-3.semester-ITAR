import { showLine } from './showLine.js';

// 003 FR-007, FR-020: one mail per freelancer per artist with the new shows and the shows they are off. link
// answers the shows without a login and ends at the answer (FR-028); overview needs the login code. The
// production manager's own text comes first (constitution I).
export function staffingRequestMail({ name, artistName, message, shows, removed, due, link, overview }) {
  const parts = [`Hej ${name}`];
  if (message) parts.push(message);
  if (shows.length) {
    parts.push(`Du er sat på disse shows med ${artistName}. Svar, om du kan, senest ${due}:\n\n${shows.map(showLine).join('\n')}`);
  }
  if (removed.length) parts.push(`Du er ikke længere med på disse shows med ${artistName}:\n\n${removed.map(showLine).join('\n')}`);
  if (link) parts.push(`Svar her, uden at logge ind. Linket samler alle de shows, du mangler at svare på, også for andre artister, og erstatter links fra tidligere mails: ${link}`);
  parts.push(`Se alle dine shows (log ind med din mail): ${overview}`);
  return { subject: shows.length ? `Nye shows: ${artistName}` : `Ændring: ${artistName}`, text: parts.join('\n\n') };
}
