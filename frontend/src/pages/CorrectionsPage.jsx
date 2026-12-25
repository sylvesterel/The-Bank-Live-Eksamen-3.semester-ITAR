import { useState } from 'react';
import CorrectionList from '../components/CorrectionList.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import MissingShows from '../components/MissingShows.jsx';
import Notice from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import useList from '../useList.js';
import { useAutomatic } from '../useMode.js';

// Hver rettelse står ét sted (FR-020); serveren udelader dem, en runde viser, med samme regel som opgaven.
export default function CorrectionsPage() {
  const automatic = useAutomatic() === true;
  const { list: corrections, error, load } = useList('/api/corrections?outsideRounds=true', { poll: automatic });
  const [notice, setNotice] = useState('');

  return (
    <>
      <PageHead title={automatic ? 'Godkend rettelser' : 'Ret i SystemOne'} crumbs={[['/opgaver', 'Opgaver']]} />
      <ErrorText>{error}</ErrorText>
      {automatic && <Notice>{notice}</Notice>}
      {corrections === null && !error && <p className="text-muted normal-case">Henter rettelser …</p>}
      {corrections?.length === 0 && (
        <EmptyState>{automatic ? 'Ingen rettelser venter på godkendelse.' : 'Der er ingen åbne rettelser uden for ugens runde.'}</EmptyState>
      )}
      {corrections?.length > 0 && (
        <section className="border border-ink bg-paper p-7">
          <CorrectionList
            corrections={corrections}
            ownNotice={!automatic}
            onChanged={(done) => {
              setNotice(done);
              return load();
            }}
          />
        </section>
      )}
      <MissingShows />
    </>
  );
}
