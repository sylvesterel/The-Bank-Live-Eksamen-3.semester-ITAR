import { useEffect } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { answerLabel, missingAnswer } from '../components/AnswerState.jsx';
import AnswersTable from '../components/AnswersTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Pager from '../components/Pager.jsx';
import PeriodSelect from '../components/PeriodSelect.jsx';
import SearchField from '../components/SearchField.jsx';
import StaffingHead from '../components/StaffingHead.jsx';
import { mineOf } from '../components/StaffingNumbers.jsx';
import Tabs from '../components/Tabs.jsx';
import useList from '../useList.js';
import usePaged from '../usePaged.js';

// Svar-filteret: mindst én aktiv freelancer har svaret (004 FR-006). "Mangler svar" er både afventer og ledig uden svar.
const answerFilters = [
  ['', 'Alle svar'],
  ['declined', answerLabel('declined')],
  ['missing', missingAnswer.label],
  ['unsent', answerLabel('unsent')],
  ['accepted', answerLabel('accepted')],
];

const tabs = [
  { id: 'true', label: 'Mine' },
  { id: 'false', label: 'Alle' },
];

function Matrix() {
  const { items: shows, total, page, size, setPage, filter, setFilter, setFilters, error } = usePaged('/api/staffing/shows', [
    ['mine', 'mine'],
    ['artist', 'artistId'],
    ['svar', 'answers'],
    ['fra', 'from'],
    ['til', 'to'],
    ['q', 'q'],
  ]);
  const { list: artists } = useList('/api/artists');
  const select = (param) => ({ value: filter(param), onChange: (event) => setFilter(param, event.target.value) });
  // Datoerne er ISO, så de kan sammenlignes som tekst. Uden beskeden ville listen bare stå tom uden forklaring.
  const backwards = filter('fra') && filter('til') && filter('til') < filter('fra');
  const pager = <Pager label="Shows og svar" page={page} size={size} total={total} onPage={setPage} />;

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Artist" as="select" {...select('artist')}>
          <option value="">Alle artister</option>
          {artists?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Field>
        <Field label="Svar" as="select" {...select('svar')}>
          {answerFilters.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field>
        <PeriodSelect from={filter('fra')} to={filter('til')} onChange={({ from, to }) => setFilters({ fra: from, til: to })} />
        <Field label="Fra" type="date" {...select('fra')} />
        <Field label="Til" type="date" {...select('til')} />
        <SearchField label="Søg" value={filter('q')} onChange={(text) => setFilter('q', text)} placeholder="Artist, setup, venue, by, freelancer" />
      </div>
      <ErrorText>{backwards ? '"Til" er før "Fra", så ingen shows kan passe. Ret en af datoerne.' : error}</ErrorText>
      {shows === null && !error && <p className="text-muted normal-case">Henter shows …</p>}
      {shows?.length === 0 && !backwards && <EmptyState>Ingen kommende shows passer til filtrene.</EmptyState>}
      {shows?.length > 0 && (
        <div className="flex flex-col gap-2">
          {pager}
          <AnswersTable shows={shows} />
          {total > size && pager}
        </div>
      )}
    </>
  );
}

// Kommende shows med freelancernes svar på tværs af artister, uafhængigt af runden (004 US1).
export default function StaffingAnswersPage() {
  const me = useOutletContext();
  const [params, setParams] = useSearchParams();
  const { list: artists, error } = useList('/api/staffing');
  const mine = artists && mineOf(artists, me);
  const chosen = params.get('mine');
  // Som artistlisten starter siden på "Mine", men på "Alle" uden egne artister. Valget skrives i URL'en, før listen
  // hentes, så den første side allerede er den rigtige.
  const fallback = mine ? String(mine.length > 0) : error ? 'false' : null;
  useEffect(() => {
    if (!chosen && fallback) {
      setParams(
        (p) => {
          p.set('mine', fallback);
          return p;
        },
        { replace: true },
      );
    }
  }, [chosen, fallback, setParams]);

  return (
    <>
      <StaffingHead
        mine={mine}
        scope={
          chosen && (
            <Tabs
              label="Hvis artister"
              tabs={tabs}
              value={chosen}
              // Som et filter i matrixen: et nyt valg starter på side 1
              onChange={(id) =>
                setParams(
                  (p) => {
                    p.set('mine', id);
                    p.delete('side');
                    return p;
                  },
                  { replace: true },
                )
              }
            />
          )
        }
      />
      <ErrorText>{error}</ErrorText>
      {chosen ? <Matrix /> : <p className="text-muted normal-case">Henter shows …</p>}
    </>
  );
}
