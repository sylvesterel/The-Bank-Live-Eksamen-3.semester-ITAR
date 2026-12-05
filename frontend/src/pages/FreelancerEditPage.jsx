import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import useList from '../useList.js';

const textLink = 'cursor-pointer uppercase underline underline-offset-4 hover:bg-mint';

export default function FreelancerEditPage() {
  const { id } = useParams();
  const me = useOutletContext();
  const navigate = useNavigate();
  // ponytail: henter hele listen for at finde én freelancer (ca. 500); GET /freelancers/{id}, hvis listen bliver stor.
  const { list: freelancers, error: loadError } = useList('/api/freelancers');
  const freelancer = freelancers?.find((f) => String(f.id) === id);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const back = `/freelancere/${id}`;

  async function request(method, body, to, notice) {
    setError('');
    try {
      await api(`/api/freelancers/${id}`, { method, body });
      navigate(to, { state: { notice } });
    } catch (err) {
      setError(err.message);
    }
  }

  function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = { name: form.get('name'), email: form.get('email'), phone: form.get('phone'), isActive: form.has('isActive') };
    request('PATCH', body, back, 'Oplysningerne er gemt.');
  }


  return (
    <>
      <PageHead
        crumbs={[
          ['/freelancere', 'Freelancere'],
          [back, freelancer?.name ?? 'Freelancer'],
        ]}
        title={`Rediger ${freelancer?.name ?? 'freelancer'}`}
        compact
        action={
          <>
            <Button as={Link} to={back} variant="ghost">
              Annullér
            </Button>
            <Button type="submit" form="freelancer-edit" disabled={!freelancer}>
              Gem <span aria-hidden="true">→</span>
            </Button>
          </>
        }
      />
      <ErrorText>{error || loadError}</ErrorText>
      {!freelancers && !loadError && <p className="text-muted normal-case">Henter freelancer …</p>}
      {freelancers && !freelancer && <EmptyState>Freelanceren findes ikke.</EmptyState>}

      {freelancer && (
        <form id="freelancer-edit" onSubmit={save} className="flex max-w-xl flex-col gap-5">
          <Field label="Navn" name="name" defaultValue={freelancer.name} autoFocus autoComplete="off" required maxLength={200} />
          <Field label="Mail" name="email" type="email" defaultValue={freelancer.email} autoComplete="off" required maxLength={254} />
          <Field label="Telefon" name="phone" type="tel" defaultValue={freelancer.phone} autoComplete="off" required maxLength={30} />
          <label className="flex items-center gap-3">
            <input type="checkbox" name="isActive" defaultChecked={freelancer.isActive} className="size-4 accent-ink" />
            Aktiv
          </label>
          {/* Kun UX: backend afviser sletning fra alle andre end administratorer. */}
          {me.role === 'admin' && !confirming && (
            <button type="button" onClick={() => setConfirming(true)} className={`self-start ${textLink}`}>
              Slet permanent
            </button>
          )}
          {me.role === 'admin' && confirming && (
            <p className="flex flex-wrap items-center gap-3 normal-case">
              Slet {freelancer.name} permanent? Alle oplysninger om personen slettes og kan ikke gendannes.
              <button type="button" className={textLink} onClick={() => request('DELETE', undefined, '/freelancere', `${freelancer.name} er slettet.`)}>
                Slet
              </button>
              <button type="button" className={textLink} onClick={() => setConfirming(false)}>
                Annullér
              </button>
            </p>
          )}
        </form>
      )}
    </>
  );
}
