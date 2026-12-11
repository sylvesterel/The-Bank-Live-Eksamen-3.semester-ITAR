import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import useList from './useList.js';

export const PAGE_SIZE = 50;

// En lang liste hentes én side ad gangen fra serveren (004 FR-008). Filtre og side står i URL'en, så de overlever et
// klik ind og tilbage, og et link kan deles. filters er [URL-parameter, API-parameter]; kun dem med en værdi sendes.
// Skriver flere filtre i én URL; et tomt filter fjernes, så URL'en kun bærer det valgte
export function writeParams(params, values) {
  for (const [param, value] of Object.entries(values)) {
    if (value) params.set(param, value);
    else params.delete(param);
  }
}

export default function usePaged(path, filters = [], { size = PAGE_SIZE } = {}) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('side')) || 1);
  const query = new URLSearchParams();
  for (const [param, key] of filters) if (params.get(param)) query.set(key, params.get(param));
  query.set('limit', size);
  query.set('offset', (page - 1) * size);
  const { list, error, run, load } = useList(`${path}?${query}`);

  // En side ud over den sidste (et gammelt link, eller listen er skrumpet) er tom uden antal, så man sendes til side 1
  const beyond = page > 1 && list?.items.length === 0;
  useEffect(() => {
    if (beyond) {
      setParams(
        (p) => {
          p.delete('side');
          return p;
        },
        { replace: true },
      );
    }
  }, [beyond, setParams]);

  // Et nyt filter starter altid på side 1, så man aldrig står på en side, der ikke findes længere. Flere filtre (fx en
  // periodes fra og til) sættes i ét kald, fordi to kald efter hinanden ville tage udgangspunkt i samme URL.
  const setFilters = (values) =>
    setParams(
      (p) => {
        writeParams(p, values);
        p.delete('side');
        return p;
      },
      { replace: true },
    );
  const setFilter = (param, value) => setFilters({ [param]: value });
  const setPage = (n) =>
    setParams((p) => {
      if (n > 1) p.set('side', n);
      else p.delete('side');
      return p;
    });

  return {
    // Indtil omstillingen til side 1 står siden som under hentning, ikke som en tom liste
    items: beyond ? null : (list?.items ?? null),
    total: list?.total ?? 0,
    page,
    size,
    error,
    run,
    load,
    filter: (param) => params.get(param) ?? '',
    setFilter,
    setFilters,
    setPage,
  };
}
