import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Kør en handling og hent igen, så visningen altid er serverens sandhed. Fejlen hører til der, hvor handlingen blev
// startet (fx ét showkort), ikke øverst på siden.
export function useRun(reload) {
  const [error, setError] = useState('');

  async function run(request) {
    setError('');
    try {
      await request();
    } catch (err) {
      setError(err.message);
      return false;
    }
    await reload();
    return true;
  }

  return { run, error, setError };
}

// Fælles for listesiderne: hent listen og kør handlinger på den. Svaret gemmes med sin sti, så en ny sti (fx et nyt
// søgeord) aldrig viser den forrige listes rækker, og kun det seneste kald vinder, så et langsomt svar ikke overskriver
// et nyere. En fejlet hentning rydder listen, så siden aldrig viser gamle data som om de var aktuelle.
export default function useList(path) {
  const [result, setResult] = useState({ path: null, list: null, error: '' });
  const latest = useRef(0);

  const load = useCallback(() => {
    const call = ++latest.current;
    return api(path).then(
      (list) => call === latest.current && setResult({ path, list, error: '' }),
      (err) => call === latest.current && setResult({ path, list: null, error: err.message }),
    );
  }, [path]);
  const { run, error } = useRun(load);

  useEffect(() => {
    load();
  }, [load]);

  const current = result.path === path ? result : { list: null, error: '' };
  return { list: current.list, error: error || current.error, run, load };
}
