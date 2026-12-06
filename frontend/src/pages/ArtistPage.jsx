import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button, { actionLink, quietLink, textLink } from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Notice, { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import useList from '../useList.js';

const showsText = (n) => `${n} ${n === 1 ? 'kommende show' : 'kommende shows'}`;

// Shows beholder deres freelancere, når setuppet ændres. Opdateringen rammer mange shows på én gang, så den bekræftes inline.
function OutOfSync({ artist, run }) {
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

export default function ArtistPage() {
  const { id } = useParams();
  const { list: artist, error, run } = useList(`/api/artists/${id}`);

  const member = (setupId, freelancerId, method, body) =>
    run(() => api(`/api/setups/${setupId}/members/${freelancerId}`, { method, body }));

  async function add(event, setupId) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api(`/api/setups/${setupId}/members`, { method: 'POST', body }))) form.reset();
  }

  function saveRelation(event, setupId, m) {
    const relation = event.target.value.trim();
    // En tom relation er ugyldig, så feltet går tilbage til den gemte værdi i stedet for at blive stående tomt.
    if (!relation) event.target.value = m.relation;
    else if (relation !== m.relation) member(setupId, m.freelancerId, 'PATCH', { relation });
  }

  return (
    <>
      <PageHead
        crumbs={[['/artister', 'Artister']]}
        title={artist?.name ?? 'Artist'}
        action={
          artist && (
            <Button as={Link} to={`/artister/${id}/rediger`} variant="ghost">
              Rediger <span aria-hidden="true">→</span>
            </Button>
          )
        }
        meta={
          artist && (
            <span>
              <span className="text-label text-muted uppercase">Agent </span>
              {artist.agent?.name ?? 'Ingen agent'}
              <span className="text-label text-muted uppercase"> · Produktion </span>
              {artist.production?.name ?? 'Ingen'}
              <span className="text-muted"> · {artist.setups.length} {artist.setups.length === 1 ? 'setup' : 'setups'} · </span>
              <Link to={`/bemanding/${id}`} className={textLink}>
                Bemanding →
              </Link>
            </span>
          )
        }
      />
      <NavigationNotice />
      {artist && <OutOfSync artist={artist} run={run} />}
      <ErrorText>{error}</ErrorText>
      {!artist && !error && <p className="text-muted normal-case">Henter artist …</p>}

      {artist?.setups.map((setup) => (
        <Section key={setup.id} title={setup.systemoneName}>
          {setup.members.length === 0 && <p className="text-muted normal-case">Der er ingen personer i setuppet endnu.</p>}
          {setup.members.length > 0 && (
            <Table label={`Personer i ${setup.systemoneName}`} headers={['Navn', 'Mail', 'Telefon', 'Relation', 'Status', '']}>
              {setup.members.map((m) => (
                <tr key={m.freelancerId} className="normal-case">
                  <td className="font-medium whitespace-nowrap">
                    <Link to={`/freelancere/${m.freelancerId}`} className="hover:bg-mint">
                      {m.name}
                    </Link>
                  </td>
                  <td>{m.email}</td>
                  <td className="whitespace-nowrap">{m.phone}</td>
                  <td>
                    {/* key genskaber feltet med serverens værdi efter hver gemning. */}
                    <input
                      key={m.relation}
                      aria-label={`Relation for ${m.name}`}
                      defaultValue={m.relation}
                      required
                      maxLength={100}
                      onBlur={(event) => saveRelation(event, setup.id, m)}
                      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      className="w-full min-w-32 border-0 border-b border-soft bg-transparent py-1 focus:border-ink"
                    />
                  </td>
                  <td>
                    <Status active={m.isActive} />
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <button type="button" className={quietLink} onClick={() => member(setup.id, m.freelancerId, 'DELETE')}>
                      Fjern<span className="sr-only"> {m.name} fra setuppet</span>
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          )}

          <details className="group">
            <summary className="inline-flex cursor-pointer items-center gap-4 border border-current px-3 py-1.5 uppercase hover:border-mint hover:bg-mint group-open:mb-5 [&::-webkit-details-marker]:hidden">
              Tilføj person <span aria-hidden="true">+</span>
            </summary>
            <form onSubmit={(event) => add(event, setup.id)} className="grid items-end gap-5 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
              <Field label="Navn" name="name" autoComplete="off" required maxLength={200} />
              <Field label="Mail" name="email" type="email" autoComplete="off" required maxLength={254} />
              <Field label="Telefon" name="phone" type="tel" autoComplete="off" required maxLength={30} />
              <Field label="Relation" name="relation" placeholder="Trommeslager" autoComplete="off" required maxLength={100} />
              <Button type="submit" variant="ghost">
                Tilføj <span aria-hidden="true">+</span>
              </Button>
            </form>
          </details>
        </Section>
      ))}
    </>
  );
}
