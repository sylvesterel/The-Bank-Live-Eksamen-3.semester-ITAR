import { useState } from 'react';
import { api } from '../../api.js';
import { useCanResolve } from '../../useMode.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import Section from '../Section.jsx';
import AutomationStatus from './AutomationStatus.jsx';
import SyncButton from './SyncButton.jsx';

// Rundesiden i automatisk drift, når ingen runde venter på koordinatoren.
export default function AutomationPanel({ automation, onOpened, onChanged }) {
  const { isCoordinator } = useCanResolve();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function open() {
    setBusy(true);
    setError('');
    try {
      const { id } = await api('/api/rounds/open', { method: 'POST' });
      await onOpened(id);
    } catch (err) {
      setError(err.message);
      // Afvist, fordi en anden åbnede den, eller ændringerne er væk; så er det viste gammelt
      if (err.status === 409) onChanged();
    }
    setBusy(false);
  }

  return (
    <Section label="Automatisk drift">
      <AutomationStatus automation={automation}>
        {isCoordinator && (
          <div className="flex flex-wrap items-center gap-3">
            {automation.waiting.changes > 0 && (
              <Button disabled={busy} onClick={open}>
                Åbn runden nu <span aria-hidden="true">→</span>
              </Button>
            )}
            <SyncButton onDone={onChanged} />
          </div>
        )}
        <ErrorText>{error}</ErrorText>
      </AutomationStatus>
    </Section>
  );
}
