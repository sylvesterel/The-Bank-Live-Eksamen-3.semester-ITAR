import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import useLogout from '../auth/useLogout.js';
import AnswerBar from '../components/AnswerBar.jsx';
import AnswerState from '../components/AnswerState.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import FreelancerFrame from '../components/FreelancerFrame.jsx';
import FreelancerShow, { needsAnswer, sharedDue } from '../components/FreelancerShow.jsx';
import Notice from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import { plural } from '../format.js';
import useList from '../useList.js';

// Et aflyst show kan ikke besvares; det står kun, så freelanceren ved det.
const answerable = (show) => !show.cancelled;

// Et ubesvaret show skal svares på, så dets valg er en tydelig ramme. Et besvaret show viser svaret, og muligheden for
// at ændre det står stille ved siden af, så en lang liste af svar ikke er en lang liste af knapper.
function Pick({ show, checked, onChange }) {
  const box = <input type="checkbox" className="size-4 accent-ink" checked={checked} onChange={onChange} />;
  if (needsAnswer(show)) {
    return (
      <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-dashed border-muted px-3 has-checked:border-solid has-checked:border-ink has-checked:bg-mint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
        {box}
        Vælg for at svare
      </label>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="flex flex-col items-start gap-1">
        <AnswerState state={show.state} quiet />
        {show.reason && <span>"{show.reason}"</span>}
      </span>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-transparent px-3 text-muted has-checked:border-ink has-checked:bg-mint has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
        {box}
        Ændr svar
      </label>
    </div>
  );
}

// Ubesvarede og besvarede shows i hver sin gruppe, så det, der mangler, ikke drukner i det, der er klaret
function Group({ title, action, children }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      {title && (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
          <h2 className="text-label tracking-wider text-muted">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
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
  // Ubesvarede først; hver gruppe i datoorden som fra serveren
  const missing = shown.filter(needsAnswer);
  const rest = shown.filter((s) => !needsAnswer(s));
  const due = sharedDue(shown);
  const card = (s) => (
    <FreelancerShow key={s.id} show={s} dueAbove={Boolean(due)}>
      {answerable(s) && <Pick show={s} checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} />}
    </FreelancerShow>
  );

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
                ? `Du mangler at svare på ${plural(missing.length, 'show', 'shows')}${due ? ` senest ${due}` : ''}. Vælg dem, og svar nederst.`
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
          {artists.length > 1 && (
            <Field as="select" label="Artist" value={artist} onChange={(e) => chooseArtist(e.target.value)} className="max-w-xs">
              <option value="">Alle artister</option>
              {artists.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Field>
          )}
          {missing.length > 0 && (
            <Group
              title="Mangler svar"
              action={
                missing.length > 1 && (
                  <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setChosen(missing.map((s) => s.id))}>
                    Vælg alle ({missing.length})
                  </Button>
                )
              }
            >
              {missing.map(card)}
            </Group>
          )}
          {/* Uden noget, der mangler, er listen bare dine shows og behøver ingen overskrift */}
          {rest.length > 0 && <Group title={missing.length > 0 ? 'Besvaret' : undefined}>{rest.map(card)}</Group>}
          <AnswerBar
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
