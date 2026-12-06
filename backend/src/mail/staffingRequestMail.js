import { showLine } from './showLine.js';

// 003 FR-007, FR-020: one mail per freelancer per artist with the new shows and the shows they are off. The
// link needs the freelancer's login code, so it carries no token (research §6). The production manager's
// own text comes first (constitution I).
export function staffingRequestMail({ name, artistName, message, shows, removed, due, link }) {
  const parts = [`Hej ${name}`];
  if (message) parts.push(message);
  if (shows.length) {
    parts.push(`Du er sat på disse shows med ${artistName}. Svar, om du kan, senest ${due}:\n\n${shows.map(showLine).join('\n')}`);
  }
  if (removed.length) parts.push(`Du er ikke længere med på disse shows med ${artistName}:\n\n${removed.map(showLine).join('\n')}`);
  parts.push(`${shows.length ? 'Svar her' : 'Se dine shows her'}: ${link}`);
  return { subject: shows.length ? `Nye shows: ${artistName}` : `Ændring: ${artistName}`, text: parts.join('\n\n') };
}
