import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function useMe() {
  const [state, setState] = useState({ me: null, loading: true });

  const reload = useCallback(
    () =>
      api('/api/me').then(
        (me) => setState({ me, loading: false }),
        () => setState({ me: null, loading: false }),
      ),
    [],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
