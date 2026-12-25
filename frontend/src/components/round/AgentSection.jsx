import { Link } from 'react-router';
import { plural } from '../../format.js';
import Button, { quietLink } from '../Button.jsx';
import Tag from '../Tag.jsx';
import ArtistState, { countsText, MissingAgent } from './ArtistState.jsx';
import TakeOver from './TakeOver.jsx';

// I en ny fane, så runden bliver stående, mens printet laves
export function PrintLink({ artist }) {
  return (
    <a href={`/print/${artist.artistId}`} target="_blank" rel="noopener" aria-label={`Print tourplan for ${artist.name}`} className={quietLink}>
      Print
    </a>
  );
}

const waiting = ['pending', 'approved'];

// Én linje per artist: navn og hvad der er ændret står stærkest; status kun, når artisten er sendt, fordi en klar
// artist er det, sektionens knap sender. Print og overtag er stille links til højre, så rækken ikke bliver en knaprække.
function ArtistLine({ round, agent, artist: a, onError }) {
  const sent = !waiting.includes(a.state);
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-soft py-2 normal-case">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        {sent ? (
          <Link to={`/opgaver/tjek-up/${a.artistId}`} className="font-medium underline-offset-4 hover:underline">
            {a.name}
          </Link>
        ) : (
          <span className="font-medium">{a.name}</span>
        )}
        <span className="text-muted">{countsText(a.counts)}</span>
        {sent && <ArtistState state={a.state} automatic={round.automatic} />}
        {a.checkupBy && <span className="text-muted">Overtaget af {a.checkupBy.name}</span>}
      </span>
      <span className="flex flex-wrap items-baseline gap-4">
        {!agent && !a.checkupBy && <MissingAgent round={round} artistId={a.artistId} />}
        <PrintLink artist={a} />
        {round.outcome === null && a.state === 'sent' && !a.checkupBy && <TakeOver round={round} artist={a} onError={onError} />}
      </span>
    </li>
  );
}

// 005 FR-001, FR-002: én agents artister med én knap. Når intet er klar, står sektionen som sendt.
export default function AgentSection({ round, agent, artists, canSend, onSend, onError }) {
  // En automatisk runde sendes samlet, så her er der kun at se, hvem der fik hvad
  const ready = round.automatic ? [] : artists.filter((a) => a.ready);
  const name = agent?.name ?? 'Uden agent';
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-2">
        <h3 className="text-label">
          {name} <span className="text-muted">· {plural(artists.length, 'artist', 'artister')}</span>
        </h3>
        {ready.length > 0 ? (
          <Button size="sm" disabled={!canSend} onClick={() => onSend(agent?.id ?? null)} aria-label={`Send ${ready.length} til ${name}`}>
            {agent ? 'Send' : 'Send uden agent'} ({ready.length}) <span aria-hidden="true">→</span>
          </Button>
        ) : (
          artists.some((a) => !waiting.includes(a.state)) && <Tag look="done">Sendt</Tag>
        )}
      </div>
      {!agent && ready.length > 0 && (
        <p className="pt-2 text-muted normal-case">Ingen får mail. Tjek-up'en venter, til du vælger en agent eller overtager den.</p>
      )}
      <ul className="flex flex-col">
        {artists.map((a) => (
          <ArtistLine key={a.artistId} round={round} agent={agent} artist={a} onError={onError} />
        ))}
      </ul>
    </div>
  );
}
