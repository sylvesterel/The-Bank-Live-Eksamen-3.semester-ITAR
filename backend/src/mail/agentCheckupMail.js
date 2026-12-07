import { button, layout, paragraph } from './layout.js';

// Internal mail (FR-035); the link needs a normal login, so it carries no token (research.md §9)
export function agentCheckupMail(artistName, link) {
  const waiting = `Der er nye ændringer i tourplanen for ${artistName}, som venter på dit tjek.`;
  return {
    subject: `Tjek-up: ${artistName}`,
    text: `${waiting}\n\nGodkend eller ret dem her: ${link}`,
    html: layout({ title: 'Tjek-up', kicker: artistName, body: [paragraph(waiting), button(link, 'Godkend eller ret')].join('\n') }),
  };
}
