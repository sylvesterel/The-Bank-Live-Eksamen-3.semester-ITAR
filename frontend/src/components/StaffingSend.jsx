import { useState } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import Button from './Button.jsx';
import Confirm from './Confirm.jsx';
import Field from './Field.jsx';

// Hvem næste mail går til: spurgte på godkendte shows og fjernede (FR-007, FR-020). To med samme navn får mailen med.
export function recipients(shows) {
  const people = new Map();
  for (const s of shows) {
    if (s.state !== 'approve') for (const m of s.members) if (m.isActive && m.state === 'unsent') people.set(m.freelancerId, m);
    for (const r of s.removals) people.set(r.freelancerId, r);
  }
  const all = [...people.values()];
  const twice = (p) => all.filter((o) => o.name === p.name).length > 1;
  return all.map((p) => (twice(p) ? `${p.name} (${p.email})` : p.name)).sort((a, b) => a.localeCompare(b, 'da'));
}

// Én mail per freelancer for alle godkendte shows; den produktionsansvarliges egen tekst står øverst (constitution I).
// Afsendelsen kan ikke fortrydes, så den bekræftes med modtagerne, og det, der ikke kommer med, siges.
export default function StaffingSend({ artistId, shows, run, onSent }) {
  const [confirming, setConfirming] = useState(false);
  const names = recipients(shows);
  const unapproved = shows.filter((s) => s.state === 'approve').length;
  if (names.length === 0) return null;

  async function send(form) {
    setConfirming(false);
    const message = new FormData(form).get('message').trim();
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artistId}/staffing/send`, { method: 'POST', body: message ? { message } : {} });
    });
    const removed = result?.removed ? ` og ${plural(result.removed, 'fjernelse', 'fjernelser')}` : '';
    if (ok) onSent(`Mail sendt til ${plural(result.freelancers, 'freelancer', 'freelancere')} om ${plural(result.shows, 'show', 'shows')}${removed}.`);
  }

  return (
    <section id="send" className="flex scroll-mt-5 flex-col gap-5 border border-ink bg-paper p-7">
      <h2 className="font-display text-2xl font-semibold tracking-display normal-case">Send mail til freelancerne</h2>
      <p className="max-w-prose leading-relaxed normal-case">
        {plural(names.length, 'freelancer', 'freelancere')} får én mail med alle deres shows og et link til at svare:{' '}
        {names.join(', ')}.
        {unapproved > 0 && (
          <span className="text-muted"> {plural(unapproved, 'show', 'shows')} til godkendelse kommer ikke med.</span>
        )}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setConfirming(true);
        }}
        className="flex max-w-2xl flex-col gap-5"
      >
        <Field as="textarea" label="Personlig tekst øverst i mailen (valgfri)" name="message" rows={3} maxLength={2000} />
        {confirming ? (
          <Confirm verb="Send" onConfirm={(event) => send(event.currentTarget.form)} onCancel={() => setConfirming(false)}>
            Send mail til {plural(names.length, 'freelancer', 'freelancere')} nu? Det kan ikke fortrydes.
          </Confirm>
        ) : (
          <Button type="submit" className="self-start">
            Send mail til {plural(names.length, 'freelancer', 'freelancere')} <span aria-hidden="true">→</span>
          </Button>
        )}
      </form>
    </section>
  );
}
