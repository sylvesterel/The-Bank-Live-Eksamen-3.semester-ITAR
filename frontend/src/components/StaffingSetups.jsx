import { useEffect } from 'react';
import useList from '../useList.js';
import ErrorText from './ErrorText.jsx';
import OutOfSync from './OutOfSync.jsx';
import SetupMembers from './SetupMembers.jsx';

// Setuppets freelancere rettes her midt i godkendelsen (FR-006), med samme komponenter som artistsiden. Sammenfoldet,
// fordi det sker sjældnere end ændringer på det enkelte show. Bemandingen hentes igen, når et setup ændres.
export default function StaffingSetups({ artistId, onChanged, staffing }) {
  const { list: artist, error, run, load } = useList(`/api/artists/${artistId}`);
  // En ændring af et show ændrer artistens tal, så de hentes igen, hver gang bemandingen er hentet igen
  useEffect(() => {
    load();
  }, [staffing, load]);
  const runAndReload = async (request) => {
    const ok = await run(request);
    if (ok) await onChanged();
    return ok;
  };
  return (
    <>
      {artist && <OutOfSync artist={artist} run={runAndReload} />}
      <details className="group flex flex-col gap-5">
        <summary className="inline-flex cursor-pointer items-center gap-4 self-start border border-current px-3 py-1.5 uppercase hover:border-mint hover:bg-mint group-open:mb-5 [&::-webkit-details-marker]:hidden">
          Ret setuppets freelancere <span aria-hidden="true" className="group-open:rotate-90">→</span>
        </summary>
        <div className="flex flex-col gap-5">
          <ErrorText>{error}</ErrorText>
          {artist?.setups.map((setup) => (
            <SetupMembers key={setup.id} setup={setup} run={runAndReload} />
          ))}
        </div>
      </details>
    </>
  );
}
