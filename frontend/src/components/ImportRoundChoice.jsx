import { useState } from 'react';
import { plural } from '../format.js';
import Button from './Button.jsx';
import { linkClass } from './RejectForm.jsx';

const box = 'flex flex-col items-start gap-3 border border-ink bg-paper px-4 py-3 leading-relaxed normal-case';

const chosen = {
  restart: 'Importen starter ugens runde forfra.',
  update: 'Importen opdaterer ugens runde. Det godkendte beholdes; nye ændringer gennemgås fra trin 02.',
};

// Ugens runde har sit udtræk, så en ny import kræver et valg (serveren afgør det igen ved godkendelsen). At
// opdatere kræver et åbent manglende show. At starte forfra nulstiller gennemgangen og bekræftes derfor først,
// som "Spring over" på rundesiden.
export default function ImportRoundChoice({ round, mode, onMode }) {
  const [confirming, setConfirming] = useState(false);

  if (mode) {
    return (
      <p className={box}>
        {chosen[mode]}
        <button type="button" className={linkClass} onClick={() => onMode('')}>
          Fortryd
        </button>
      </p>
    );
  }
  return (
    <div className={box}>
      <p className="max-w-prose">
        Ugens runde er i gang, og udtrækket er uploadet.{' '}
        {round.missingShows > 0
          ? `Der er ${plural(round.missingShows, 'manglende show', 'manglende shows')}, så runden kan opdateres med det nye udtræk.`
          : 'Et nyt udtræk kan kun importeres, hvis runden startes forfra.'}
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
        <span className="flex flex-wrap items-center gap-3">
          {round.missingShows > 0 && (
            <Button size="sm" onClick={() => onMode('update')}>
              Opdatér ugens runde
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Start ugens runde forfra
          </Button>
        </span>
      )}
    </div>
  );
}
