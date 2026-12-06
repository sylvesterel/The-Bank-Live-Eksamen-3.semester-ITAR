import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';
import Confirm from '../Confirm.jsx';

// Artistens række med næste skridt, uanset hvor de andre er (003 FR-021). Åbne agentrettelser holder ikke artisten
// tilbage, men "Send til produktion" kræver en bekræftelse. Den står i en række for sig under artisten, så teksten har
// plads, og tabellen ikke skifter bredde. En lukket runde har ingen handlinger.
export default function ArtistRow({ round, artist: a, columns, onDone, onError, children }) {
  const [confirming, setConfirming] = useState(false);
  const open = round.outcome === null;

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

  const send = () => run('production', { confirm: a.state === 'corrections' }, `${a.name} er sendt til produktion.`);
  let action = null;
  if (open && a.state === 'checked') {
    action = (
      <Button variant="ghost" size="sm" onClick={() => run('release', undefined, `${a.name} er sendt videre.`)}>
        Send videre <span aria-hidden="true">→</span>
      </Button>
    );
  } else if (open && (a.state === 'ready' || a.state === 'corrections')) {
    action = (
      <Button variant="ghost" size="sm" onClick={() => (a.state === 'corrections' ? setConfirming(true) : send())}>
        Send til produktion <span aria-hidden="true">→</span>
      </Button>
    );
  }

  return (
    <>
      <tr>
        {children}
        <td className="text-right">{action}</td>
      </tr>
      {confirming && (
        <tr>
          <td colSpan={columns}>
            <div className="whitespace-normal">
              <Confirm verb="Send til produktion" onConfirm={send} onCancel={() => setConfirming(false)}>
                Agentens rettelser til {a.name} er ikke rettet i SystemOne endnu. Produktionen får showene med
                rettelserne, og de bliver stående under "Ret i SystemOne", til nogen har rettet dem dér.
              </Confirm>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
