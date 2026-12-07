import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { plural } from '../format.js';
import Button, { actionLink } from './Button.jsx';
import Confirm from './Confirm.jsx';
import Notice from './Notice.jsx';

const coming = (n) => plural(n, 'kommende show', 'kommende shows');

// Shows beholder deres freelancere, når setuppet ændres (FR-048). Opdateringen rammer mange shows på én gang, så den
// bekræftes. Manuelt ændrede shows afviger med vilje og springes over; de kan kun opdateres ét ad gangen på showet.
export default function OutOfSync({ artist, run }) {
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');
  const n = artist.showsOutOfSync;
  const edited = artist.showsFreelancersEdited;

  async function sync() {
    setConfirming(false);
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artist.id}/freelancers/sync`, { method: 'POST' });
    });
    if (ok) setNotice(`${coming(result.shows)} har nu setuppets freelancere.`);
  }

  if (n === 0 && edited === 0) return <Notice>{notice}</Notice>;
  return (
    <div className="flex flex-col gap-3 border border-dashed border-ink bg-paper p-5 normal-case">
      <h2 className="text-label text-muted uppercase">Afviger fra setuppet</h2>
      <Notice>{notice}</Notice>
      {n > 0 &&
        (confirming ? (
          <Confirm verb={`Opdatér ${plural(n, 'show', 'shows')}`} onConfirm={sync} onCancel={() => setConfirming(false)}>
            Giv {coming(n)} setuppets nuværende freelancere? Freelancere, der ikke længere er i setuppet, tages af showene og
            får besked ved næste afsendelse, hvis de er spurgt.
          </Confirm>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{coming(n)} har andre freelancere end setuppet.</span>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
              Opdatér til setuppet <span aria-hidden="true">→</span>
            </Button>
          </div>
        ))}
      {edited > 0 && (
        <p className="flex flex-wrap items-center gap-3 text-muted">
          {plural(edited, 'show er', 'shows er')} ændret manuelt og springes over.
          <Link to={`/shows?periode=all&artist=${artist.id}&manuelt=true`} className={actionLink}>
            Se {edited === 1 ? 'showet' : 'showene'} →
          </Link>
        </p>
      )}
    </div>
  );
}
