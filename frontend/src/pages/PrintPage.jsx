import { useEffect, useRef } from 'react';
import { useParams } from 'react-router';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { dateText, feeText, weekday } from '../format.js';
import useList from '../useList.js';

// Sidefoden fra tourplan-PDF'en
const COMPANY = ['The Bank Live - CVR 38437844', 'Refshalevej 159A, 1432 København K'];

// fields er de felter (backend/src/shows/fields.js), der gør cellen fed, når de er ændret og venter på agenten.
const columns = [
  { label: 'Dag', cell: (s) => weekday(s.startDate, s.endDate) },
  { label: 'Dato', fields: ['start_date', 'end_date'], cell: (s) => dateText(s.startDate, s.endDate) },
  { label: 'Tid', fields: ['time_text'], cell: (s) => s.timeText },
  { label: 'Venue', fields: ['venue'], cell: (s) => s.venue },
  { label: 'By', fields: ['city'], cell: (s) => s.city },
  { label: 'Setup', fields: ['set_length', 'setup'], cell: (s) => [s.setLength, s.setupName].filter(Boolean).join(' - ') },
  { label: 'Noter', fields: ['notes'], cell: (s) => s.notes },
  { label: 'Status', fields: ['systemone_status'], cell: (s) => s.systemoneStatus, className: 'bg-mint text-center font-semibold' },
  { label: 'Honorar', fields: ['fee'], cell: (s) => feeText(s.fee), className: 'text-right' },
];

// Til datoer, agenten skriver i hånden
const BLANK_ROWS = 4;

const today = new Intl.DateTimeFormat('da-DK', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());

// Siden og sidefoden som PDF'en: A4 på tværs, sidetal "1/3". Står kun i dokumentet, mens siden er vist, så andre sider
// printes som før. Farverne printes, ellers forsvinder den sorte overskrift og de grønne statusfelter.
// ponytail: marginbokse virker i Chrome og Edge; Safari og Firefox printer uden sidefod.
const pageCss = `
  @page {
    size: A4 landscape;
    margin: 10mm 10mm 16mm;
    @bottom-left { content: "Print - Agent\\A ${today}"; white-space: pre; font: 7pt "Inter Tight", sans-serif; }
    @bottom-center { content: "${COMPANY.join('\\A ')}"; white-space: pre; font: 7pt "Inter Tight", sans-serif; }
    @bottom-right { content: counter(page) "/" counter(pages); font: 7pt "Inter Tight", sans-serif; }
  }
  body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  @media print { body { background: none; } }
`;

function changedFields(show) {
  return new Set(show.changes.filter((c) => c.kind === 'changed' && c.step !== 'checked').map((c) => c.field));
}

function Row({ show }) {
  const changed = changedFields(show);
  return (
    <tr className="break-inside-avoid">
      {/* Alle mærker, så et show med ny dag og ny tid siger begge dele på papiret (006 FR-005) */}
      <td className="px-1 align-top whitespace-nowrap">
        {show.tags.map((t) => (
          <span key={t.key} className={`mb-0.5 block px-1 ${t.key === 'new' ? 'bg-mint' : 'border border-ink'}`}>
            {t.label}
          </span>
        ))}
      </td>
      {columns.map(({ label, fields = [], cell, className = '' }) => (
        <td key={label} className={`bg-soft px-2 py-1 ${className} ${fields.some((f) => changed.has(f)) ? 'font-bold underline' : ''}`}>
          {cell(show)}
        </td>
      ))}
    </tr>
  );
}

// 005 FR-005: én artists tourplan med honorar til en agent, der svarer på papir. Print-dialogen åbner, når showene og
// logoet er hentet, så PDF'en aldrig mangler dem. Aflyste shows står ikke på papiret.
export default function PrintPage() {
  const { artistId } = useParams();
  const artist = useList(`/api/artists/${artistId}`);
  const shows = useList(`/api/shows?artistId=${artistId}&period=coming&limit=200`);
  const logo = useRef(null);
  const printed = useRef(false);
  const ready = Boolean(artist.list && shows.list);

  useEffect(() => {
    if (!ready || printed.current) return;
    printed.current = true;
    Promise.all([document.fonts.ready, logo.current?.decode().catch(() => {})]).then(() => window.print());
  }, [ready]);

  const rows = shows.list?.items.filter((s) => s.state !== 'cancelled') ?? [];
  const agent = artist.list?.agent?.active ? artist.list.agent.name : 'Uden agent';
  const cut = shows.list && shows.list.total > shows.list.items.length;

  return (
    <main className="mx-auto flex max-w-[297mm] flex-col gap-4 p-8 font-display text-[11px] tracking-normal normal-case print:max-w-none print:p-0">
      <style>{pageCss}</style>
      {artist.list && <title>{`Tourplan - ${artist.list.name} - ${today} - Agent`}</title>}
      <div className="flex items-center gap-4 print:hidden">
        <Button onClick={() => window.print()}>Print eller gem som PDF</Button>
        <span className="text-muted">Fed og understreget: ændret siden sidste tjek-up.</span>
      </div>
      <ErrorText>{artist.error || shows.error}</ErrorText>

      <header className="flex items-start justify-between">
        <img ref={logo} src="/logo-bank.png" alt="The Bank Live" className="h-10" />
        <p className="font-semibold">Agent - {agent}</p>
      </header>
      <h1 className="text-3xl font-bold tracking-display">{artist.list?.name ?? ' '}</h1>
      {cut && <p>Kun de første {shows.list.items.length} af {shows.list.total} kommende shows står her.</p>}

      {ready && (
        <table className="w-full border-separate border-spacing-[2px] text-left">
          <thead>
            <tr>
              <th className="w-7">
                <span className="sr-only">Ændring</span>
              </th>
              {columns.map(({ label }) => (
                <th key={label} scope="col" className="bg-ink px-2 py-1 text-center text-[12px] font-medium text-paper uppercase">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((show) => (
              <Row key={show.id} show={show} />
            ))}
            {Array.from({ length: BLANK_ROWS }, (_, i) => (
              <tr key={`blank-${i}`}>
                <td />
                {columns.map(({ label }) => (
                  <td key={label} className="h-6 bg-soft" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
