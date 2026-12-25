import { useState } from 'react';
import { api } from '../api.js';
import { useRun } from '../useList.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import Tag from './Tag.jsx';

const often = (weeks) => (weeks === 1 ? 'Hver uge' : `Hver ${weeks}. uge`);

// Den første hentning sker, mens der slås til, og tager lidt tid. Svarer SystemOne ikke, gemmes intet, og fejlen står
// ved knappen.
export default function AutomationSettings({ settings, reload }) {
  const { automatic, roundIntervalWeeks } = settings;
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const { run, error } = useRun(reload);

  async function save(body, done, working = 'Gemmer …') {
    setBusy(working);
    setNotice('');
    if (await run(() => api('/api/settings', { method: 'PUT', body }))) setNotice(done);
    setBusy('');
  }

  const toggle = () =>
    save(
      { automatic: !automatic },
      automatic ? 'Automatisk drift er slået fra.' : 'Automatisk drift er slået til, og shows er hentet fra SystemOne.',
      automatic ? undefined : 'Henter shows fra SystemOne …',
    );

  return (
    <Section title="Automatisk drift">
      <p className="max-w-prose leading-relaxed text-muted normal-case">
        Shows hentes af sig selv fra SystemOne, og ændringerne samles, til næste runde åbner. Koordinatoren godkender hele runden
        på én gang, og administratorerne godkender agenternes rettelser, som så skrives i SystemOne.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Tag look={automatic ? 'done' : 'idle'}>{automatic ? 'Slået til' : 'Slået fra'}</Tag>
        <Button variant="ghost" size="sm" disabled={Boolean(busy)} onClick={toggle}>
          {automatic ? 'Slå fra' : 'Slå til'}
        </Button>
        <span role="status" className="text-muted normal-case">
          {busy}
        </span>
      </div>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <Field
        as="select"
        label="Runden åbner"
        // Uncontrolled som koordinatorvalget: valget står, mens det gemmes, og key henter serverens værdi bagefter.
        key={roundIntervalWeeks}
        defaultValue={roundIntervalWeeks}
        disabled={Boolean(busy)}
        onChange={(event) => save({ roundIntervalWeeks: Number(event.target.value) }, 'Rundens interval er gemt.')}
        className="max-w-sm"
      >
        {Array.from({ length: 8 }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {often(i + 1)}
          </option>
        ))}
      </Field>
    </Section>
  );
}
