// Internal mail (FR-026, FR-035, BPMN "Send meddelelse med rettelser"); values are display text
export function agentCorrectionsMail(artistName, corrections, link) {
  const lines = corrections.map(
    (c) => `- ${c.date}, ${c.venue ?? 'uden venue'}. ${c.label}: ${c.systemoneValue || '(tom)'} → ${c.correctedValue}`,
  );
  return {
    subject: `Agentrettelser: ${artistName}`,
    text: `Agenten har afsluttet tjek-up for ${artistName} med rettelser, der skal ind i SystemOne:\n\n${lines.join('\n')}\n\nRet dem her: ${link}`,
  };
}
