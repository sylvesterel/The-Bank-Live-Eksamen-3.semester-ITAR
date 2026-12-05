import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// Fælles for listesiderne: hent listen, kør en handling og hent igen, så tabellen altid viser serverens sandhed.
export default function useList(path) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(
    () => api(path).then(setList, (err) => setError(err.message)),
    [path],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function run(request) {
    setError('');
    try {
      await request();
    } catch (err) {
      setError(err.message);
      return false;
    }
    await load();
    return true;
  }

  return { list, error, run, load };
}
