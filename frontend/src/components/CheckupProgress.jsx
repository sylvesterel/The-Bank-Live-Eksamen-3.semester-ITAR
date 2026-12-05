import useList from '../useList.js';

// Sendt = mangler agentens godkendelse; tjekket eller sendt videre = færdig. Andre tilstande er ikke et tjek-up endnu.
const DONE = ['checked', 'released'];
const COUNTED = ['sent', ...DONE];

// Hvor langt agenten er med sine tjek-ups i de åbne runder. Samme formsprog som MiniPipeline: fyldt mint = færdig,
// sort = den viste, stiplet = mangler, og teksten ved siden af, så den kan læses uden farvesyn.
export default function CheckupProgress({ artistId }) {
  const { list } = useList('/api/rounds/current');
  if (!list) return null;
  const entries = [list.active, ...list.followUp]
    .filter(Boolean)
    .flatMap((round) => round.artists.map((artist) => ({ ...artist, roundId: round.id })));
  const agentId = entries.find((a) => String(a.artistId) === String(artistId))?.agent?.id;
  const mine = entries.filter((a) => agentId && a.agent?.id === agentId && COUNTED.includes(a.state));
  if (mine.length === 0) return null;
  const done = mine.filter((a) => DONE.includes(a.state)).length;

  return (
    <p className="flex flex-wrap items-center gap-3">
      <span aria-hidden="true" className="flex gap-1">
        {mine.map((a) => {
          const look = DONE.includes(a.state)
            ? 'border-ink bg-mint'
            : String(a.artistId) === String(artistId)
              ? 'border-ink bg-ink'
              : 'border-dashed border-muted';
          return <span key={`${a.roundId}-${a.artistId}`} title={a.name} className={`h-2 w-6 border ${look}`} />;
        })}
      </span>
      <span className="normal-case">
        {done} af {mine.length} tjek-ups godkendt
      </span>
    </p>
  );
}
