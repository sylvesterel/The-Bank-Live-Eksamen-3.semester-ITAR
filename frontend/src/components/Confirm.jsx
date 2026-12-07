import Button from './Button.jsx';

// Bekræftelsen står, hvor handlingen startede: spørgsmålet med konsekvensen, så verbet og Annullér. Fokus flyttes til
// verbet, så tastatur og skærmlæser lander i bekræftelsen. Har bekræftelsen et felt, får feltet fokus i stedet
// (autoFocus={false}), så ét Enter aldrig springer feltet over.
export default function Confirm({ children, verb, onConfirm, onCancel, autoFocus = true }) {
  return (
    <div role="group" aria-label="Bekræft" className="flex flex-wrap items-center gap-3 border border-ink bg-paper p-3 normal-case">
      <div className="mr-auto max-w-prose leading-relaxed">{children}</div>
      <Button size="sm" autoFocus={autoFocus} onClick={onConfirm}>
        {verb} <span aria-hidden="true">→</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Annullér
      </Button>
    </div>
  );
}
