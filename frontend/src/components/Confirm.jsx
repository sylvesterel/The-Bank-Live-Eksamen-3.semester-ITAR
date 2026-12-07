import Button from './Button.jsx';

// Bekræftelsen står, hvor handlingen startede: spørgsmålet med konsekvensen, så verbet og Annullér. Fokus flyttes til
// verbet, så tastatur og skærmlæser lander i bekræftelsen.
export default function Confirm({ children, verb, onConfirm, onCancel }) {
  return (
    <div role="group" aria-label="Bekræft" className="flex flex-wrap items-center gap-3 border border-ink bg-paper p-3 normal-case">
      <span className="mr-auto max-w-prose leading-relaxed">{children}</span>
      <Button size="sm" autoFocus onClick={onConfirm}>
        {verb} <span aria-hidden="true">→</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Annullér
      </Button>
    </div>
  );
}
