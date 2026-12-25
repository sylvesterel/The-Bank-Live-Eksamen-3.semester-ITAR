import { useState } from 'react';
import { Link } from 'react-router';
import { dueText, plural, who } from '../../format.js';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';
import Section from '../Section.jsx';
import Table from '../Table.jsx';
import ArtistRow from './ArtistRow.jsx';
import ArtistState, { MissingPerson, useRoundFrom } from './ArtistState.jsx';

const headers = ['Artist', 'Produktionsansvarlig', 'Status', 'Sendt', ''];

// Trin 7 (003 FR-021): hvor hver artist er på vej til produktionen, og hvem der modtager den. En artist sendes, så
// snart den er klar; godkendelsen af trinnet sender resten. Artistnavnet fører til bemandingen.
export default function ProductionStep({ round, onChanged }) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const from = useRoundFrom(round);
  const done = (text) => {
    setNotice(text);
    onChanged();
  };
  const sent = round.artists.filter((a) => a.state === 'production').length;

  if (round.artists.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen artister blev sendt til agenterne i runden.</p>;
  }
  return (
    <Section label={round.outcome === null ? 'Send til produktion' : 'Til produktion'}>
      <p className="text-muted normal-case">
        {plural(sent, 'artist', 'artister')} af {round.artists.length} er sendt til produktion.
        {round.automatic && ' En artist sendes af sig selv, når agenten har godkendt, og agentens rettelser er skrevet i SystemOne.'}
      </p>
      <Notice>{notice}</Notice>
      <ErrorText>{error}</ErrorText>
      <Table label="Artister til produktion" headers={headers}>
        {round.artists.map((a) => (
          <ArtistRow key={a.artistId} round={round} artist={a} columns={headers.length} onDone={done} onError={setError}>
            <td className="normal-case">
              <Link to={`/bemanding/${a.artistId}`} state={{ from }} className="font-medium underline-offset-4 hover:underline">
                {a.name}
              </Link>
            </td>
            <td className="normal-case">{a.production?.name ?? <MissingPerson round={round} artistId={a.artistId} role="produktionsansvarlig" />}</td>
            <td>
              <ArtistState state={a.state} automatic={round.automatic} />
            </td>
            <td className="text-muted normal-case">{a.productionAt ? `${round.automatic ? 'Automatisk' : who(a.productionBy)}, ${dueText(a.productionAt)}` : '–'}</td>
          </ArtistRow>
        ))}
      </Table>
    </Section>
  );
}
