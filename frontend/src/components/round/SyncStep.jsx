import { dueText } from '../../format.js';
import { useCanResolve } from '../../useMode.js';
import Section from '../Section.jsx';
import SyncButton from './SyncButton.jsx';

export const syncText = (automation) =>
  automation.lastSyncAt ? `Sidst hentet fra SystemOne ${dueText(automation.lastSyncAt)}.` : 'Der er ikke hentet fra SystemOne endnu.';

// Trin 1 i en automatisk runde: der er intet at uploade, kun at se, at hentningen kører.
export default function SyncStep({ automation, onChanged }) {
  const { isCoordinator } = useCanResolve();
  return (
    <Section label="Hentet fra SystemOne">
      <p className="max-w-prose leading-relaxed normal-case">
        SystemOne melder selv ændringer, og Back Office henter dem med det samme. {automation && syncText(automation)}
      </p>
      {automation && isCoordinator && (
        <div className="flex flex-wrap items-center gap-3">
          <SyncButton onDone={onChanged} />
        </div>
      )}
    </Section>
  );
}
