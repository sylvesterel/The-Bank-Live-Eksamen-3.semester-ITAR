import { useNavigate } from 'react-router';

// overflow-x-auto kun på små skærme: på desktop ville den bryde position: sticky på overskrifterne.
// wide er tabeller, der er bredere end deres plads (tourplanen); de ruller vandret og opgiver sticky.
// border-separate, fordi en sticky celle mister sin kant med border-collapse.
// framed er en liste, der står alene på siden: papirfladen med ramme, uden en Section om.
// fixed giver lige brede kolonner, så flere ens tabeller under hinanden står på linje (fx bemandingens shows).
export default function Table({ label, headers, wide = false, framed = false, fixed = false, children }) {
  const table = (
    <div className={wide ? 'overflow-x-auto' : 'overflow-x-auto lg:overflow-visible'}>
      <table className={`w-full ${fixed ? 'table-fixed' : ''} border-separate border-spacing-0 [&_td]:border-b [&_td]:border-soft [&_td]:py-2 [&_td]:pr-3.5 [&_td]:whitespace-nowrap`}>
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
  return framed ? <div className="border border-ink bg-paper px-3">{table}</div> : table;
}

// Hele rækken fører videre; et ægte link i rækken bærer tastatur og skærmlæser. Klik på links, knapper og felter i
// rækken klarer de selv, så der ikke navigeres to gange.
export function LinkRow({ to, className = '', children }) {
  const navigate = useNavigate();
  return (
    <tr
      onClick={(event) => !event.target.closest('a, button, input, select, label') && navigate(to)}
      className={`cursor-pointer hover:bg-soft ${className}`}
    >
      {children}
    </tr>
  );
}

// Aktiv er det normale og står derfor stille; kun en deaktiveret person skal falde i øjnene. Form og tekst, ikke kun
// farve, så status kan læses uden farvesyn. Deaktiveret kræver ingen handling og er derfor ikke rød.
export function Status({ active }) {
  return active ? (
    <span className="text-label whitespace-nowrap text-muted normal-case">Aktiv</span>
  ) : (
    <span className="border border-dashed border-muted px-1.5 py-0.5 text-label whitespace-nowrap text-muted normal-case">
      <span aria-hidden="true">○ </span>Deaktiveret
    </span>
  );
}
