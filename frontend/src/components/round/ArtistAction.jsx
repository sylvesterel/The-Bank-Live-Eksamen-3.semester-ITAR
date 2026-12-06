import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';

// Næste skridt for én artist, uanset hvor de andre er (003 FR-021). Åbne agentrettelser holder ikke artisten
// tilbage, men "Send til produktion" kræver en bekræftelse, fordi de fortsætter i "Ret i SystemOne".
export default function ArtistAction({ round, artist: a, onDone, onError }) {
  const [confirming, setConfirming] = useState(false);
  if (round.outcome !== null) return null;

  async function run(path, body, notice) {
    onError('');
    try {
      await api(`/api/rounds/${round.id}/artists/${a.artistId}/${path}`, { method: 'POST', body });
    } catch (err) {
      onError(err.message);
      return;
    }
    setConfirming(false);
    onDone(notice);
  }

  if (a.state === 'checked') {
    return (
      <Button variant="ghost" size="sm" onClick={() => run('release', undefined, `${a.name} er sendt videre.`)}>
        Send videre <span aria-hidden="true">→</span>
      </Button>
    );
  }
  if (a.state !== 'ready' && a.state !== 'corrections') return null;
  const send = () => run('production', { confirm: a.state === 'corrections' }, `${a.name} er sendt til produktion.`);
  if (confirming) {
    return (
      <span className="flex flex-wrap items-center justify-end gap-2 normal-case">
        Agentrettelserne fortsætter i "Ret i SystemOne".
        <Button variant="ghost" size="sm" onClick={send}>
          Send alligevel <span aria-hidden="true">→</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Annullér
        </Button>
      </span>
    );
  }
  return (
    <Button variant="ghost" size="sm" onClick={() => (a.state === 'corrections' ? setConfirming(true) : send())}>
      Send til produktion <span aria-hidden="true">→</span>
    </Button>
  );
}
