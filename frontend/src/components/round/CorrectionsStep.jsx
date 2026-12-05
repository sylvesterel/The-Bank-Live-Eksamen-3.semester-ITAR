import { useState } from 'react';
import useList from '../../useList.js';
import ArtistReview from '../ArtistReview.jsx';
import CorrectionList from '../CorrectionList.jsx';
import ErrorText from '../ErrorText.jsx';

// Trin 3: ret koordinatorens rettelser i SystemOne, og godkend derefter de artister, der havde dem.
export default function CorrectionsStep({ round, onChanged }) {
  const { list, error, load } = useList('/api/corrections');
  const corrections = list?.filter((c) => c.kind === 'coordinator');
  // Gennemgangen henter selv sine rettelser, så den startes forfra, når listen her ændrer dem.
  const [version, setVersion] = useState(0);

  async function changed() {
    await Promise.all([load(), onChanged()]);
    setVersion((v) => v + 1);
  }

  return (
    <>
      <ErrorText>{error}</ErrorText>
      {list === null && !error && <p className="text-muted">Henter rettelser …</p>}
      {corrections?.length === 0 && (
        <p className="max-w-prose leading-relaxed text-muted normal-case">Der er ingen åbne rettelser at rette i SystemOne.</p>
      )}
      {corrections?.length > 0 && (
        <section aria-label="Rettelser til SystemOne" className="border border-ink bg-paper p-7">
          <CorrectionList corrections={corrections} onChanged={changed} />
        </section>
      )}
      <ArtistReview key={version} round={round} onChanged={onChanged} />
    </>
  );
}
