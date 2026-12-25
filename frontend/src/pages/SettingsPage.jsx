import { useState } from 'react';
import { api } from '../api.js';
import AutomationSettings from '../components/AutomationSettings.jsx';
import EmployeeSelect from '../components/EmployeeSelect.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Notice from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import useList from '../useList.js';

export default function SettingsPage() {
  const { list: settings, error, run, load } = useList('/api/settings');
  const [notice, setNotice] = useState('');

  async function save(responsibleCoordinatorUserId) {
    setNotice('');
    if (await run(() => api('/api/settings', { method: 'PUT', body: { responsibleCoordinatorUserId } }))) {
      setNotice('Koordinatoren er gemt.');
    }
  }

  return (
    <>
      <PageHead title="Indstillinger" />
      <Notice>{notice}</Notice>
      <ErrorText>{error}</ErrorText>
      {!settings && !error && <p className="text-muted normal-case">Henter indstillinger …</p>}

      {settings && (
        <Section title="Opgavefordeling">
          <p className="max-w-prose leading-relaxed text-muted normal-case">
            {settings.automatic
              ? 'Koordinatoren godkender runden og får tjek-ups for artister uden agent.'
              : 'Koordinatoren får ugens runde, "Ret i SystemOne" og tjek-ups for artister uden agent.'}{' '}
            Uden en koordinator går opgaverne til administratorerne, og der kan ikke sendes til agenter.
          </p>
          <EmployeeSelect
            label="Ansvarlig koordinator"
            empty="Ingen koordinator"
            value={settings.responsibleCoordinator?.id}
            onChange={save}
          />
        </Section>
      )}
      {settings && <AutomationSettings settings={settings} reload={load} />}
    </>
  );
}
