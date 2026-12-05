// overflow-x-auto kun på små skærme: på desktop ville den bryde position: sticky på overskrifterne.
// wide er tabeller, der er bredere end deres plads (tourplanen); de ruller vandret og opgiver sticky.
// border-separate, fordi en sticky celle mister sin kant med border-collapse.
export default function Table({ label, headers, wide = false, children }) {
  return (
    <div className={wide ? 'overflow-x-auto' : 'overflow-x-auto lg:overflow-visible'}>
      <table className="w-full border-separate border-spacing-0 [&_td]:border-b [&_td]:border-soft [&_td]:py-2 [&_td]:pr-3.5 [&_td]:whitespace-nowrap">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {headers.map((header, i) => (
              <th
                key={i}
                scope="col"
                className="sticky top-0 z-1 border-b border-ink bg-paper py-2.5 pr-3.5 text-left text-label font-normal whitespace-nowrap text-muted"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

// Aktiv er det normale og står derfor stille; kun en deaktiveret person skal falde i øjnene. Form og tekst, ikke kun
// farve, så status kan læses uden farvesyn. Deaktiveret kræver ingen handling og er derfor ikke rød.
export function Status({ active }) {
  return active ? (
    <span className="text-label whitespace-nowrap text-muted">Aktiv</span>
  ) : (
    <span className="border border-dashed border-muted px-1.5 py-0.5 text-label whitespace-nowrap text-muted">
      <span aria-hidden="true">○ </span>Deaktiveret
    </span>
  );
}
