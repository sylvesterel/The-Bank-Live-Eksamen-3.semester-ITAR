import { api } from '../api.js';
import EmployeeSelect from '../components/EmployeeSelect.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import useList from '../useList.js';

export default function SettingsPage() {
  const { list: settings, error, run } = useList('/api/settings');

  const save = (responsibleCoordinatorUserId) =>
    run(() => api('/api/settings', { method: 'PUT', body: { responsibleCoordinatorUserId } }));

  return (
    <>
      <PageHead title="Indstillinger" />
      <ErrorText>{error}</ErrorText>
      {!settings && !error && <p className="text-muted normal-case">Henter indstillinger …</p>}

      {settings && (
        <Section title="Ansvarlig koordinator">
          <p className="text-muted normal-case">
            Koordinatoren får mandagsopgaven, "Godkend ændringer", "Ret i SystemOne" og tjek-ups for artister uden agent.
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
    </>
  );
}
