import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { dateText, place } from '../format.js';
import useList from '../useList.js';
import { useCanResolve } from '../useMode.js';
import Button, { quietLink } from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import Table from './Table.jsx';

const headers = ['Dato', 'Artist', 'Venue', 'Note', 'Meldt af', ''];
const artistHeaders = headers.filter((h) => h !== 'Artist');

function ArtistField() {
  const { list: artists } = useList('/api/artists');
  return (
    <Field as="select" label="Artist" name="artistId" required defaultValue="">
      <option value="" disabled>
        Vælg …
      </option>
      {artists?.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </Field>
  );
}

// En melding er kun en bestilling: showet oprettes i SystemOne og kommer ind med næste udtræk, som lukker meldingen.
// Med en artist er den givet, så kun dato, sted og note skal udfyldes.
function ReportForm({ artist, onReport }) {

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { artistId = artist?.id, ...rest } = Object.fromEntries(new FormData(form));
    if (await onReport({ ...rest, artistId: Number(artistId) })) form.reset();
  }

  return (
    <form onSubmit={submit} className="grid items-end gap-5 sm:grid-cols-2 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
      {!artist && <ArtistField />}
      <Field label="Startdato" name="startDate" type="date" required />
      <Field label="Venue" name="venue" maxLength={300} />
      <Field label="By" name="city" maxLength={200} />
      <Field label="Note" name="note" maxLength={500} placeholder="fx tid og setup" className={artist ? 'xl:col-span-2' : ''} />
      <Button type="submit">
        Meld <span aria-hidden="true">→</span>
      </Button>
    </form>
  );
}

function explanation(artist, automatic) {
  const closes = 'Meldingen lukkes af sig selv, når showet er hentet fra SystemOne.';
  if (artist) {
    return `Shows, der er aftalt, men ikke oprettet i SystemOne endnu. Koordinatoren opretter dem${automatic ? `. ${closes}` : ', og næste import lukker meldingen.'}`;
  }
  return automatic
    ? `Opret showet i SystemOne. ${closes}`
    : 'Opret showet i SystemOne, og upload et nyt udtræk. Importen lukker meldingen, når showet kommer med, også selvom ugens runde er i gang.';
}

// Uden artist er det koordinatorens liste under "Ret i SystemOne". Med en artist er det artistens tourplan (006 FR-007),
// hvor artistens agent også kan melde; serveren afgør det (constitution III), her skjules formularen kun for andre.
export default function MissingShows({ artist = null }) {
  const me = useOutletContext();
  const { list: reports, error, run } = useList(artist ? `/api/missing-shows?artistId=${artist.id}` : '/api/missing-shows');
  const { isCoordinator, automatic } = useCanResolve();
  const canReport = isCoordinator || (artist?.agent?.active && artist.agent.id === me.id);
  const [notice, setNotice] = useState('');

  async function act(request, done) {
    setNotice('');
    const ok = await run(request);
    if (ok) setNotice(done);
    return ok;
  }
  const report = (body) => act(() => api('/api/missing-shows', { method: 'POST', body }), 'Showet er meldt som manglende.');
  const close = (id) => act(() => api(`/api/missing-shows/${id}/close`, { method: 'POST' }), 'Meldingen er lukket.');

  // På artistens sider står sektionen kun, når den har noget at vise eller kan bruges.
  if (artist && !canReport && !reports?.length && !error) return null;

  return (
    <Section title={artist ? 'Ikke i SystemOne endnu' : 'Manglende shows'}>
      <p className="max-w-prose leading-relaxed normal-case">
        {explanation(artist, automatic)}
      </p>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      {reports?.length > 0 && (
        <Table label={artist ? `Ikke i SystemOne endnu for ${artist.name}` : 'Manglende shows'} headers={artist ? artistHeaders : headers}>
          {reports.map((r) => (
            <tr key={r.id} className="normal-case">
              <td>{dateText(r.startDate)}</td>
              {!artist && <td className="font-medium">{r.artist.name}</td>}
              <td className={artist ? 'font-medium' : ''}>{place(r) || '–'}</td>
              <td className="whitespace-normal">{r.note || '–'}</td>
              <td className="text-label text-muted">{r.createdBy?.name}</td>
              <td className="text-right">
                {isCoordinator && (
                  <button type="button" className={quietLink} onClick={() => close(r.id)}>
                    Luk<span className="sr-only"> meldingen for {r.artist.name}</span>
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {reports?.length === 0 && <p className="text-muted normal-case">Der er ingen åbne meldinger.</p>}
      {canReport && <ReportForm artist={artist} onReport={report} />}
    </Section>
  );
}
