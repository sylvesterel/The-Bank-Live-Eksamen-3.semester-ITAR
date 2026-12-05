import { useState } from 'react';
import Button from './Button.jsx';
import { linkClass } from './RejectForm.jsx';

const box = 'flex flex-col items-start gap-3 border border-ink bg-paper px-4 py-3 leading-relaxed normal-case';

// Ugens runde har sit udtræk, så en ny import kræver et valg (serveren afgør det igen ved godkendelsen).
// At starte forfra nulstiller gennemgangen og bekræftes derfor først, som "Spring over" på rundesiden.
export default function ImportRoundChoice({ mode, onMode }) {
  const [confirming, setConfirming] = useState(false);

  if (mode === 'restart') {
    return (
      <p className={box}>
        Importen starter ugens runde forfra.
        <button type="button" className={linkClass} onClick={() => onMode('')}>
          Fortryd
        </button>
      </p>
    );
  }
  return (
    <div className={box}>
      <p className="max-w-prose">
        Ugens runde er i gang, og udtrækket er uploadet. Et nyt udtræk kan kun importeres, hvis runden startes forfra.
      </p>
      {confirming ? (
        <span className="flex flex-wrap items-center gap-3">
          Ændringer, der ikke er sendt til agenterne, skal gennemgås igen fra trin 02.
          <Button variant="ghost" size="sm" onClick={() => onMode('restart')}>
            Start forfra
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Annullér
          </Button>
        </span>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
          Start ugens runde forfra
        </Button>
      )}
    </div>
  );
}
