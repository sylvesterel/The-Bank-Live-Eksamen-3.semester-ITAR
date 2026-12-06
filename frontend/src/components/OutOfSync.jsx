import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Button, { actionLink } from './Button.jsx';
import Notice from './Notice.jsx';

const showsText = (n) => `${n} ${n === 1 ? 'kommende show' : 'kommende shows'}`;

// Shows beholder deres freelancere, når setuppet ændres. Opdateringen rammer mange shows på én gang, så den bekræftes inline.
export default function OutOfSync({ artist, run }) {
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');
  const n = artist.showsOutOfSync;

  async function sync() {
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artist.id}/freelancers/sync`, { method: 'POST' });
    });
    setConfirming(false);
    if (ok) setNotice(`Freelancerne er opdateret på ${showsText(result.shows)}.`);
  }

  const edited = artist.showsFreelancersEdited;

  return (
    <>
      <Notice>{notice}</Notice>
      {/* Manuelt ændrede shows er med vilje anderledes end setuppet, så masseopdateringen springer dem over. */}
      {edited > 0 && (
        <p className="flex flex-wrap items-center gap-3 text-muted normal-case">
          {edited === 1 ? '1 show' : `${edited} shows`} er manuelt ændret.
          <Link to={`/shows?artistId=${artist.id}&freelancere=manuelt`} className={actionLink}>
            Se {edited === 1 ? 'showet' : 'showene'} →
          </Link>
        </p>
      )}
      {n > 0 && !confirming && (
        <div className="flex flex-wrap items-center gap-3 normal-case">
          {showsText(n)} har andre freelancere end setuppet.
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Opdatér freelancere på {n} {n === 1 ? 'show' : 'shows'} <span aria-hidden="true">→</span>
          </Button>
        </div>
      )}
      {n > 0 && confirming && (
        <p className="flex flex-wrap items-center gap-3 normal-case">
          Giv {showsText(n)} setuppets nuværende freelancere?
          <button type="button" className={actionLink} onClick={sync}>
            Opdatér
          </button>
          <button type="button" className={actionLink} onClick={() => setConfirming(false)}>
            Annullér
          </button>
        </p>
      )}
    </>
  );
}
