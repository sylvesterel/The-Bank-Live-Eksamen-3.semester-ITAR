import { button, layout, link as textLink, NOTE, paragraph, quote } from './layout.js';
import { showLine, showTable } from './showLine.js';

// 003 FR-007, FR-020: one mail per freelancer per artist with the new shows, the shows asked again because they
// changed (FR-012, with what changed), and the shows they are off. link answers the shows without a login and ends
// at the answer (FR-028); overview needs the login code. The production manager's own text comes first (constitution I).
export function staffingRequestMail({ name, artistName, message, shows, changed, removed, due, link, overview }) {
  const hello = `Hej ${name}`;
  const asked = `Du er sat på disse nye shows med ${artistName}. Svar, om du kan, senest ${due}`;
  const again = `Disse shows med ${artistName} er ændret, siden du fik dem sidst. Dit tidligere svar gælder ikke længere, så svar igen, om du stadig kan, senest ${due}`;
  const off = `Du er ikke længere med på disse shows med ${artistName}`;
  const reach = 'Linket samler alle de shows, du mangler at svare på, også for andre artister, og erstatter links fra tidligere mails';
  const overviewNote = 'Se alle dine shows (log ind med din mail)';
  const title = shows.length && changed.length ? 'Nye og ændrede shows' : shows.length ? 'Nye shows' : changed.length ? 'Ændrede shows' : 'Ændring i dine shows';
  const subject = `${shows.length || changed.length ? title : 'Ændring'}: ${artistName}`;

  const parts = [hello];
  if (message) parts.push(message);
  if (shows.length) parts.push(`${asked}:\n\n${shows.map(showLine).join('\n')}`);
  if (changed.length) parts.push(`${again}:\n\n${changed.map(showLine).join('\n')}`);
  if (removed.length) parts.push(`${off}:\n\n${removed.map(showLine).join('\n')}`);
  if (link) parts.push(`Svar her, uden at logge ind. ${reach}: ${link}`);
  parts.push(`${overviewNote}: ${overview}`);

  const html = [paragraph(hello)];
  if (message) html.push(quote(message));
  if (shows.length) html.push(paragraph(`${asked}.`), showTable(shows));
  if (changed.length) html.push(paragraph(`${again}.`), showTable(changed));
  if (removed.length) html.push(paragraph(`${off}.`), showTable(removed));
  if (link) html.push(button(link, 'Svar her'), paragraph(`Uden at logge ind. ${reach}.`, NOTE));
  html.push(textLink(overview, overviewNote));

  return { subject, text: parts.join('\n\n'), html: layout({ title, kicker: artistName, body: html.join('\n'), brand: 'bank' }) };
}
