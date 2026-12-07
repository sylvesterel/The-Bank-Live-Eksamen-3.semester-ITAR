import { button, cell, esc, layout, muted, paragraph, table } from './layout.js';

// Internal mail (FR-026, FR-035, BPMN "Send meddelelse med rettelser"); values are display text
export function agentCorrectionsMail(artistName, corrections, link) {
  const intro = `Agenten har afsluttet tjek-up for ${artistName} med rettelser, der skal ind i SystemOne`;
  const lines = corrections.map(
    (c) => `- ${c.date}, ${c.venue ?? 'uden venue'}. ${c.label}: ${c.systemoneValue || '(tom)'} → ${c.correctedValue}`,
  );
  // The app's way of showing a change: the old value struck through and muted, the new one plain
  const rows = corrections.map(
    (c) =>
      `<tr>${cell(`${esc(c.date)}<br>${c.venue ? esc(c.venue) : muted('Uden venue')}`, 'white-space:nowrap;width:150px')}${cell(
        `${muted(esc(c.label))}<br>${c.systemoneValue ? muted(`<s>${esc(c.systemoneValue)}</s>`) : muted('(tom)')} &rarr; <strong>${esc(c.correctedValue)}</strong>`,
      )}</tr>`,
  );
  return {
    subject: `Agentrettelser: ${artistName}`,
    text: `${intro}:\n\n${lines.join('\n')}\n\nRet dem her: ${link}`,
    html: layout({
      title: 'Agentrettelser',
      kicker: artistName,
      body: [paragraph(`${intro}.`), table(['Show', 'Rettelse'], rows), button(link, 'Ret dem i runden')].join('\n'),
    }),
  };
}
