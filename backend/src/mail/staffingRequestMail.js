import { showLine } from './showLine.js';

// 003 FR-007: one mail per freelancer per artist. The link needs the freelancer's login code, so it carries
// no token (research §6). The production manager's own text comes first (constitution I).
export function staffingRequestMail({ name, artistName, message, shows, due, link }) {
  const intro = message ? `${message}\n\n` : '';
  return {
    subject: `Nye shows: ${artistName}`,
    text: `Hej ${name}\n\n${intro}Du er sat på disse shows med ${artistName}. Svar, om du kan, senest ${due}:\n\n${shows.map(showLine).join('\n')}\n\nSvar her: ${link}`,
  };
}
