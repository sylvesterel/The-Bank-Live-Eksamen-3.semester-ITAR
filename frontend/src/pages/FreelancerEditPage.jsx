import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import useList from '../useList.js';

const deleteWarning = 'Alle oplysninger om personen slettes og kan ikke gendannes';

export default function FreelancerEditPage() {
  const { id } = useParams();
  const me = useOutletContext();
  const navigate = useNavigate();
  // ponytail: henter hele listen for at finde én freelancer (ca. 500); GET /freelancers/{id}, hvis listen bliver stor.
  const { list: freelancers, error: loadError } = useList('/api/freelancers');
  const freelancer = freelancers?.find((f) => String(f.id) === id);
  const [error, setError] = useState('');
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

  function remove() {
    if (window.confirm(`Slet ${freelancer.name} permanent?\n\n${deleteWarning}.`)) {
      request('DELETE', undefined, '/freelancere', `${freelancer.name} er slettet.`);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <nav aria-label="Brødkrumme" className="text-label text-muted">
          <span aria-hidden="true">← </span>
          <Link to="/freelancere" className="hover:text-ink">
            Freelancere
          </Link>
          {' / '}
          <Link to={back} className="hover:text-ink">
            {freelancer?.name ?? 'Freelancer'}
          </Link>
        </nav>
        <PageHead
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
      </div>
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
          {me.role === 'admin' && (
            <button type="button" onClick={remove} className="self-start cursor-pointer underline underline-offset-4 hover:bg-mint">
              Slet permanent
            </button>
          )}
        </form>
      )}
    </>
  );
}
