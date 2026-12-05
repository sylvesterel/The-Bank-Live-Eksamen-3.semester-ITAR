// Internal mail (FR-035); the link needs a normal login, so it carries no token (research.md §9)
export function agentCheckupMail(artistName, link) {
  return {
    subject: `Tjek-up: ${artistName}`,
    text: `Der er nye ændringer i tourplanen for ${artistName}, som venter på dit tjek.\n\nGodkend eller ret dem her: ${link}`,
  };
}
