import Section from './Section.jsx';
import Table from './Table.jsx';

const kindText = { new: 'Nyt show', missing: 'Mangler i SystemOne', returned: 'Tilbage i SystemOne' };
const stepText = {
  coordinator: 'Afventer koordinator',
  ready: 'Godkendt af koordinator',
  sent: 'Sendt til agent',
  checked: 'Tjekket af agent',
};
const resolutionText = { done: 'Rettet i SystemOne', import: 'Lukket af import', rejected: 'Afvist' };

function OldNew({ from, to }) {
  return (
    <>
      <span className="text-muted line-through">{from ?? '–'}</span> → <span className="font-medium">{to ?? '–'}</span>
    </>
  );
}

// Showets ventende ændringer og rettelser; hver sektion vises kun, når den har indhold.
export default function ShowHistory({ show }) {
  return (
    <>
      {show.changes.length > 0 && (
        <Section title="Ændringer">
          <Table label="Ændringer, der venter" headers={['Ændring', 'Trin']}>
            {show.changes.map((c) => (
              <tr key={c.id} className="normal-case">
                <td>{kindText[c.kind] ?? <>{c.label} <OldNew from={c.oldValue} to={c.newValue} /></>}</td>
                <td className="text-muted">{stepText[c.step]}</td>
              </tr>
            ))}
          </Table>
        </Section>
      )}

      {show.corrections.length > 0 && (
        <Section title="Rettelser">
          <Table label="Rettelser" headers={['Rettelse', 'Af', 'Status']}>
            {show.corrections.map((c) => (
              <tr key={c.id} className="normal-case">
                <td>
                  {c.label} <OldNew from={c.systemoneValue} to={c.correctedValue} />
                </td>
                <td>{c.createdBy.name}</td>
                <td className="text-muted">
                  {c.resolution ? resolutionText[c.resolution] : c.applied ? 'Står på showet, mangler i SystemOne' : 'SystemOne har en anden værdi'}
                  {c.rejectReason && `: ${c.rejectReason}`}
                </td>
              </tr>
            ))}
          </Table>
        </Section>
      )}
    </>
  );
}
