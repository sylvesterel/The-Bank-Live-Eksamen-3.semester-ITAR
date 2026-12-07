// Ét sprog for statusmærker: form og tekst, ikke kun farve, så status kan læses uden farvesyn.
// ○ venter, □ klar til næste skridt, ■ færdig. Kun "action" bruger alert, fordi den kræver handling nu.
const looks = {
  idle: { glyph: '○', className: 'border border-dashed border-muted text-muted' },
  waiting: { glyph: '○', className: 'border border-dashed border-ink' },
  ready: { glyph: '□', className: 'border border-ink' },
  done: { glyph: '■', className: 'bg-mint' },
  action: { glyph: '✕', className: 'bg-alert' },
};

export default function Tag({ look, glyph = looks[look].glyph, children }) {
  return (
    <span className={`inline-block px-1.5 py-0.5 text-label leading-none whitespace-nowrap uppercase ${looks[look].className}`}>
      <span aria-hidden="true">{glyph} </span>
      {children}
    </span>
  );
}
