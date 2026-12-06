import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { api } from '../api.js';
import useLogout from '../auth/useLogout.js';
import AnswerState from '../components/AnswerState.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import FreelancerFrame from '../components/FreelancerFrame.jsx';
import FreelancerShow, { needsAnswer } from '../components/FreelancerShow.jsx';
import Notice from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import { plural } from '../format.js';
import useList from '../useList.js';

// Et aflyst show kan ikke besvares; det står kun, så freelanceren ved det.
const answerable = (show) => !show.cancelled;

// Et ubesvaret show siger det allerede med sin frist
function Status({ show }) {
  if (show.cancelled || needsAnswer(show)) return null;
  return (
    <span className="flex flex-col items-start gap-1">
      <AnswerState state={show.state} quiet />
      {show.reason && <span>"{show.reason}"</span>}
    </span>
  );
}

// Valgte shows besvares samlet: "Kan" med det samme, "Kan ikke" først med en begrundelse (FR-010). Bjælken står
// fast i bunden, så svaret kan gives uden at rulle tilbage, uanset hvor langt nede det sidste valg blev truffet.
function Answers({ chosen, run, error, onDone, onClear }) {
  const [declining, setDeclining] = useState(false);
  if (chosen.length === 0) return null;
  const count = chosen.length === 1 ? 'det valgte show' : `dine ${chosen.length} valgte shows`;

  async function send(answer, reason) {
    const ok = await run(() => api('/api/my/answers', { method: 'POST', body: { showIds: chosen, answer, ...(reason && { reason }) } }));
    if (!ok) return;
    setDeclining(false);
    onDone(`Dit svar er gemt for ${plural(chosen.length, 'show', 'shows')}.`);
  }

  function decline(event) {
    event.preventDefault();
    send('declined', new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-5 flex flex-col gap-3 border-t border-ink bg-paper p-4 normal-case md:mx-0 md:border">
      {declining ? (
        <form onSubmit={decline} className="flex flex-col gap-4 md:flex-row md:items-end">
          <Field label={`Hvorfor kan du ikke? Gælder ${count}`} name="reason" required maxLength={500} pattern=".*\S.*" autoFocus className="md:min-w-96" />
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Button type="submit" className="min-h-11">
              Send <span aria-hidden="true">→</span>
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setDeclining(false)}>
              Tilbage
            </Button>
          </div>
        </form>
      ) : (
        <>
          <span className="flex flex-wrap items-baseline justify-between gap-3">
            <span className="font-medium">Svar for {count}</span>
            <Button variant="ghost" size="sm" className="border-transparent" onClick={onClear}>
              Fravælg alle
            </Button>
          </span>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Button className="min-h-11" onClick={() => send('accepted')}>
              Kan <span aria-hidden="true">✓</span>
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setDeclining(true)}>
              Kan ikke <span aria-hidden="true">✕</span>
            </Button>
          </div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export default function MyShowsPage() {
  const me = useOutletContext();
  const { logout, error: logoutError } = useLogout();
  const { list: shows, error, run } = useList('/api/my/shows');
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState([]);
  const [notice, setNotice] = useState('');

  const artists = [...new Map((shows ?? []).map((s) => [String(s.artist.id), s.artist.name])).entries()];
  const artist = params.get('artist') ?? '';
  const shown = (shows ?? []).filter((s) => !artist || String(s.artist.id) === artist);
  // Ubesvarede først, ellers i datoorden som fra serveren
  const ordered = [...shown.filter(needsAnswer), ...shown.filter((s) => !needsAnswer(s))];
  const missing = shown.filter(needsAnswer);

  const toggle = (id) => setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const chooseArtist = (id) => {
    setChosen([]);
    setParams(id ? { artist: id } : {});
  };

  return (
    <FreelancerFrame
      right={
        <div className="flex items-center gap-4">
          <span>{me.name}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Log ud <span aria-hidden="true">→</span>
          </Button>
        </div>
      }
    >
      <PageHead
        title="Mine shows"
        meta={
          shows?.length > 0 && (
            <span>
              {missing.length
                ? `Du mangler at svare på ${plural(missing.length, 'show', 'shows')}. Vælg dem, og svar nederst.`
                : 'Du har svaret på alle dine shows. Vælg et show for at ændre dit svar.'}
            </span>
          )
        }
      />
      {/* Fejl ved et svar står i svarbjælken, hvor der blev trykket */}
      <ErrorText>{logoutError || (chosen.length === 0 && error)}</ErrorText>
      <Notice>{notice}</Notice>
      {shows === null && !error && <p className="text-muted normal-case">Henter shows …</p>}
      {shows?.length === 0 && <EmptyState>Du har ingen shows endnu. Når du bliver spurgt til et show, kan du se det her.</EmptyState>}

      {shows?.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-5">
            {artists.length > 1 && (
              <Field as="select" label="Artist" value={artist} onChange={(e) => chooseArtist(e.target.value)} className="min-w-60">
                <option value="">Alle artister</option>
                {artists.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Field>
            )}
            {missing.length > 1 && (
              <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setChosen(missing.map((s) => s.id))}>
                Vælg alle ubesvarede ({missing.length})
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-3">
            {ordered.map((s) => (
              <FreelancerShow key={s.id} show={s}>
                <Status show={s} />
                {answerable(s) && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-dashed border-muted px-3 has-checked:border-solid has-checked:border-ink has-checked:bg-mint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
                    <input type="checkbox" className="size-4 accent-ink" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} />
                    {needsAnswer(s) ? 'Vælg for at svare' : 'Vælg for at ændre svar'}
                  </label>
                )}
              </FreelancerShow>
            ))}
          </div>
          <Answers
            chosen={chosen}
            run={run}
            error={error}
            onClear={() => setChosen([])}
            onDone={(text) => {
              setChosen([]);
              setNotice(text);
              // Kvitteringen og det, der mangler, står øverst
              window.scrollTo({ top: 0 });
            }}
          />
        </>
      )}
    </FreelancerFrame>
  );
}
