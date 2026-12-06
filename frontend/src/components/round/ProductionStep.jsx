import { useState } from 'react';
import { Link } from 'react-router';
import { dueText, plural } from '../../format.js';
import { textLink } from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';
import Section from '../Section.jsx';
import Table from '../Table.jsx';
import ArtistAction from './ArtistAction.jsx';
import ArtistState from './ArtistState.jsx';

const who = (user) => user?.name ?? 'en slettet bruger';

// Trin 7 (003 FR-021): hvor hver artist er på vej til produktionen, og hvem der modtager den. En artist sendes, så
// snart den er klar; godkendelsen af trinnet sender resten. Uden produktionsansvarlig vælger koordinatoren en.
export default function ProductionStep({ round, onChanged }) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const done = (text) => {
    setNotice(text);
    onChanged();
  };
  const sent = round.artists.filter((a) => a.state === 'production').length;

  if (round.artists.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen artister blev sendt til agenterne i runden.</p>;
  }
  return (
    <Section label="Send til produktion">
      <p className="text-muted normal-case">
        {plural(sent, 'artist', 'artister')} af {round.artists.length} er sendt til produktion.
      </p>
      <Notice>{notice}</Notice>
      <ErrorText>{error}</ErrorText>
      <Table label="Artister til produktion" headers={['Artist', 'Produktionsansvarlig', 'Status', 'Sendt', '']}>
        {round.artists.map((a) => (
          <tr key={a.artistId}>
            <td className="font-medium normal-case">{a.name}</td>
            <td className="normal-case">
              {a.production?.name ?? (
                <Link to={`/artister/${a.artistId}/rediger`} className={textLink}>
                  Vælg produktionsansvarlig →
                </Link>
              )}
            </td>
            <td>
              <ArtistState state={a.state} />
            </td>
            <td className="text-muted normal-case">
              {a.productionAt ? (
                <Link to={`/bemanding/${a.artistId}`} className="hover:bg-mint">
                  {who(a.productionBy)}, {dueText(a.productionAt)}
                </Link>
              ) : (
                '–'
              )}
            </td>
            <td className="text-right">
              <ArtistAction round={round} artist={a} onDone={done} onError={setError} />
            </td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}
