import { Link } from 'react-router';
import useList from '../../useList.js';
import CorrectionList from '../CorrectionList.jsx';
import ErrorText from '../ErrorText.jsx';

const muted = 'max-w-prose leading-relaxed text-muted normal-case';
const names = (artists) => artists.map((a) => a.name).join(', ');

// Trin 3: ret koordinatorens rettelser i SystemOne. De står allerede på showene, så ingen artist venter på dem.
export default function CorrectionsStep({ round, onChanged }) {
  const { list, error, load } = useList('/api/corrections');
  const corrections = list?.filter((c) => c.kind === 'coordinator');
  // En import efter trin 2 kan give nye ændringer; de gennemgås under trin 2.
  const pending = round.artists.filter((a) => a.state === 'pending');

  return (
    <>
      {pending.length > 0 && (
        <p className={muted}>
          Nye ændringer hos {names(pending)}.{' '}
          <Link to={`?runde=${round.id}&trin=review`} className="underline underline-offset-4 hover:bg-mint">
            Gennemgå dem under trin 02 →
          </Link>
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      {list === null && !error && <p className="text-muted">Henter rettelser …</p>}
      {corrections?.length === 0 && <p className={muted}>Der er ingen åbne rettelser at rette i SystemOne.</p>}
      {corrections?.length > 0 && (
        <section aria-label="Rettelser til SystemOne" className="border border-ink bg-paper p-7">
          <CorrectionList corrections={corrections} onChanged={() => Promise.all([load(), onChanged()])} />
        </section>
      )}
    </>
  );
}
