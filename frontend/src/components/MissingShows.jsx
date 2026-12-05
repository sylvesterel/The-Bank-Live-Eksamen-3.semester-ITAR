import { useState } from 'react';
import { api } from '../api.js';
import { dateText } from '../format.js';
import useList from '../useList.js';
import Button from './Button.jsx';
import { useCanResolve } from './CorrectionList.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';
import Notice from './Notice.jsx';
import { linkClass } from './RejectForm.jsx';
import Section from './Section.jsx';
import Table from './Table.jsx';

// En melding er kun en bestilling: showet oprettes i SystemOne og kommer ind med næste udtræk, som lukker meldingen.
function ReportForm({ onReport }) {
  const { list: artists } = useList('/api/artists');

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { artistId, ...rest } = Object.fromEntries(new FormData(form));
    if (await onReport({ ...rest, artistId: Number(artistId) })) form.reset();
  }

  return (
    <form onSubmit={submit} className="grid items-end gap-5 sm:grid-cols-2 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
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
      <Field label="Startdato" name="startDate" type="date" required />
      <Field label="Venue" name="venue" maxLength={300} />
      <Field label="By" name="city" maxLength={200} />
      <Field label="Note" name="note" maxLength={500} />
      <Button type="submit">
        Meld <span aria-hidden="true">→</span>
      </Button>
    </form>
  );
}

export default function MissingShows() {
  const { list: reports, error, run } = useList('/api/missing-shows');
  const { canResolve } = useCanResolve();
  const [notice, setNotice] = useState('');

  async function act(request, done) {
    setNotice('');
    const ok = await run(request);
    if (ok) setNotice(done);
    return ok;
  }
  const report = (body) => act(() => api('/api/missing-shows', { method: 'POST', body }), 'Showet er meldt som manglende.');
  const close = (id) => act(() => api(`/api/missing-shows/${id}/close`, { method: 'POST' }), 'Meldingen er lukket.');

  return (
    <Section title="Manglende shows">
      <p className="max-w-prose leading-relaxed normal-case">
        Opret showet i SystemOne, og upload et nyt udtræk. Importen lukker meldingen, når showet kommer med, også selvom
        ugens runde er i gang.
      </p>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      {reports?.length > 0 && (
        <Table label="Manglende shows" headers={['Dato', 'Artist', 'Venue', 'Note', 'Meldt af', '']}>
          {reports.map((r) => (
            <tr key={r.id} className="normal-case">
              <td>{dateText(r.startDate)}</td>
              <td className="font-medium">{r.artist.name}</td>
              <td>{[r.venue, r.city].filter(Boolean).join(', ') || '–'}</td>
              <td className="whitespace-normal">{r.note || '–'}</td>
              <td className="text-label text-muted">{r.createdBy?.name}</td>
              <td className="text-right">
                {canResolve && (
                  <button type="button" className={`text-label text-muted hover:text-ink ${linkClass}`} onClick={() => close(r.id)}>
                    Luk<span className="sr-only"> meldingen for {r.artist.name}</span>
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {reports?.length === 0 && <p className="text-muted normal-case">Der er ingen åbne meldinger.</p>}
      {canResolve && <ReportForm onReport={report} />}
    </Section>
  );
}
