// Form og tekst, ikke kun farve: fyldt mint = kan, stiplet = venter, ramme = regnes som ledig. "Kan ikke" er alert hos
// medarbejderne, fordi den kræver en afløser; hos freelanceren selv er den bare et svar (quiet).
const states = {
  unsent: { label: 'Ikke sendt', glyph: '○', className: 'border border-dashed border-muted text-muted' },
  awaiting: { label: 'Afventer svar', glyph: '○', className: 'border border-dashed border-ink' },
  accepted: { label: 'Kan', glyph: '■', className: 'bg-mint' },
  declined: { label: 'Kan ikke', glyph: '✕', className: 'bg-alert' },
  assumed: { label: 'Ledig (intet svar)', glyph: '□', className: 'border border-ink' },
};

export default function AnswerState({ state, quiet = false }) {
  const look = states[state];
  const className = quiet && state === 'declined' ? 'border border-ink' : look.className;
  return (
    <span className={`px-1.5 py-0.5 text-label leading-none whitespace-nowrap uppercase ${className}`}>
      <span aria-hidden="true">{look.glyph} </span>
      {look.label}
    </span>
  );
}
