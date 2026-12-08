import { button, label, layout, paragraph, quote } from './layout.js';
import { showLine, showTable } from './showLine.js';

// 003 FR-013: one mail per artist for the shows declined in one answer. The freelancer is cc and reply-to,
// so the production manager and the freelancer can write on in the same thread.
export function declinesMail({ freelancerName, artistName, reason, shows, link }) {
  const cannot = `${freelancerName} kan ikke disse shows med ${artistName}`;
  const reply = `Svar på denne mail for at skrive med ${freelancerName}.`;
  return {
    subject: `Kan ikke: ${freelancerName}, ${artistName}`,
    text: `${cannot}:\n\n${shows.map((s) => showLine(s)).join('\n')}\n\nBegrundelse: ${reason}\n\n${reply} Find en afløser her: ${link}`,
    html: layout({
      title: `${freelancerName} kan ikke`,
      kicker: artistName,
      body: [paragraph(`${cannot}.`), showTable(shows), label('Begrundelse'), quote(reason), paragraph(reply), button(link, 'Find en afløser')].join('\n'),
    }),
  };
}
