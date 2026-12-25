import { changeKinds } from '../../showFields.js';
import Section from '../Section.jsx';

// Hvordan ugen gik i tal (004 FR-004). En overskredet tjek-up er historik her og kræver ikke handling, så intet er alert.
// Tallene står øverst på linje, også når en etiket brydes over to linjer.
export default function RoundTotals({ totals, automatic }) {
  const figures = [
    ['Artister', totals.artists],
    ...Object.entries(changeKinds).map(([key, kind]) => [kind.title, totals.changes[key]]),
    ['Agentrettelser', totals.agentCorrections],
    ['Overskredne tjek-ups', totals.checkupsOverdue],
  ];
  return (
    <Section title={automatic ? 'Tal for runden' : 'Tal for ugen'}>
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-7">
        {figures.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1">
            <dt className="text-label text-muted">{label}</dt>
            <dd className={`font-display text-2xl font-semibold ${value ? '' : 'text-muted'}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
