import { useState } from 'react';
import { api } from '../../api.js';
import { actionLink } from '../Button.jsx';
import Confirm from '../Confirm.jsx';
import TakeOver from './TakeOver.jsx';

// Artistens række med næste skridt, uanset hvor de andre er (003 FR-021). Handlingen er et tekstlink, ikke en knap:
// mange rækker med hver sin ramme konkurrerer med trinnets egen knap. Åbne agentrettelser holder ikke artisten
// tilbage, men "Send til produktion" kræver en bekræftelse. Den står i en række for sig under artisten, så teksten har
// plads, og tabellen ikke skifter bredde. En lukket runde har ingen handlinger, og i en automatisk går artisten selv videre.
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
  if (open && a.state === 'sent' && !a.checkupBy) {
    action = <TakeOver round={round} artist={a} onError={onError} />;
  } else if (open && !round.automatic && a.state === 'checked') {
    action = (
      <button
        type="button"
        aria-label={`Send ${a.name} videre`}
        className={actionLink}
        onClick={() => run('release', undefined, `${a.name} er sendt videre.`)}
      >
        Send videre <span aria-hidden="true">→</span>
      </button>
    );
  } else if (open && !round.automatic && (a.state === 'ready' || a.state === 'corrections')) {
    action = (
      <button
        type="button"
        aria-label={`Send ${a.name} til produktion`}
        className={actionLink}
        onClick={() => (a.state === 'corrections' ? setConfirming(true) : send())}
      >
        Send til produktion <span aria-hidden="true">→</span>
      </button>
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
