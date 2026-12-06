import { showLine } from './showLine.js';

// 003 FR-013: one mail per artist for the shows declined in one answer. The freelancer is cc and reply-to,
// so the production manager and the freelancer can write on in the same thread.
export function declinesMail({ freelancerName, artistName, reason, shows, link }) {
  return {
    subject: `Kan ikke: ${freelancerName}, ${artistName}`,
    text: `${freelancerName} kan ikke disse shows med ${artistName}:\n\n${shows.map(showLine).join('\n')}\n\nBegrundelse: ${reason}\n\nSvar på denne mail for at skrive med ${freelancerName}. Find en afløser her: ${link}`,
  };
}
