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

const POLL_MS = 3000;
// Ét mistet svar siger intet; bliver serveren ved med at tie, skal siden sige, at det viste kan være gammelt.
const POLL_FAILS = 3;

// En fane, ingen ser, spørger ikke. En åben formular (data-editing) holder også siden i ro: et nyt svar kunne ellers
// flytte det, der rettes, og tage den skrevne tekst med sig.
const pollPaused = () => document.hidden || document.querySelector('[data-editing]') !== null;

// Fælles for listesiderne: hent listen og kør handlinger på den. Svaret gemmes med sin sti, så en ny sti (fx et nyt
// søgeord) aldrig viser den forrige listes rækker, og kun det seneste kald vinder, så et langsomt svar ikke overskriver
// et nyere. En fejlet hentning rydder listen, så siden aldrig viser gamle data som om de var aktuelle.
// poll henter igen i det stille, så ændringer fra SystemOne og andre brugere ses uden genindlæsning.
export default function useList(path, { poll = false } = {}) {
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

  useEffect(() => {
    if (!poll) return undefined;
    let stopped = false;
    let busy = false;
    let fails = 0;
    async function tick() {
      if (busy || pollPaused()) return;
      busy = true;
      const call = latest.current;
      // En hentning eller handling startet imens er nyere end dette svar
      const outdated = () => stopped || call !== latest.current || pollPaused();
      try {
        const list = await api(path);
        fails = 0;
        // Et uændret svar beholder den gamle visning, så siden ikke tegnes om hvert tredje sekund
        const same = (r) => r.path === path && !r.error && JSON.stringify(r.list) === JSON.stringify(list);
        if (!outdated()) setResult((r) => (same(r) ? r : { path, list, error: '' }));
      } catch (err) {
        fails += 1;
        if (fails >= POLL_FAILS && !outdated()) setResult((r) => ({ path, list: r.path === path ? r.list : null, error: err.message }));
      }
      busy = false;
    }
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [path, poll]);

  const current = result.path === path ? result : { list: null, error: '' };
  return { list: current.list, error: error || current.error, run, load };
}
