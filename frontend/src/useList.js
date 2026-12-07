import { useCallback, useEffect, useState } from 'react';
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

// Fælles for listesiderne: hent listen og kør handlinger på den.
export default function useList(path) {
  const [list, setList] = useState(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(
    () =>
      api(path).then(
        (data) => {
          setList(data);
          setLoadError('');
        },
        (err) => setLoadError(err.message),
      ),
    [path],
  );
  const { run, error } = useRun(load);

  useEffect(() => {
    load();
  }, [load]);

  return { list, error: error || loadError, run, load };
}
