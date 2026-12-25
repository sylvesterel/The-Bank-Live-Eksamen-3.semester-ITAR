import { button, cell, esc, layout, muted, paragraph, table } from './layout.js';

const ASKS = {
  manual: { waiting: 'der skal ind i SystemOne', text: 'Ret dem her', button: 'Ret dem i runden' },
  automatic: { waiting: 'som skrives i SystemOne, når du godkender dem', text: 'Godkend dem her', button: 'Se og godkend' },
};

// Internal mail (FR-026, FR-035, BPMN "Send meddelelse med rettelser"); values are display text
export function agentCorrectionsMail(artistName, corrections, link, automatic) {
  const ask = ASKS[automatic ? 'automatic' : 'manual'];
  const intro = `Agenten har afsluttet tjek-up for ${artistName} med rettelser, ${ask.waiting}`;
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
    text: `${intro}:\n\n${lines.join('\n')}\n\n${ask.text}: ${link}`,
    html: layout({
      title: 'Agentrettelser',
      kicker: artistName,
      body: [paragraph(`${intro}.`), table(['Show', 'Rettelse'], rows), button(link, ask.button)].join('\n'),
    }),
  };
}
