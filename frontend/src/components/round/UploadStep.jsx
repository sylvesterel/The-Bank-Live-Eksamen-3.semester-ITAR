import { Link } from 'react-router';
import { dueText } from '../../format.js';
import Button from '../Button.jsx';

// Efter upload er runden låst: et nyt udtræk starter den forfra, eller åbner en ny runde, når den er sendt.
function uploadedText(upload, sent) {
  const by = upload.approvedBy ? ` af ${upload.approvedBy.name}` : '';
  return `Udtrækket er uploadet ${dueText(upload.approvedAt)}${by}. ${sent ? 'Et nyt udtræk åbner en ny runde.' : 'Et nyt udtræk starter runden forfra.'}`;
}

export default function UploadStep({ round }) {
  const upload = round.steps.find((s) => s.key === 'upload');
  const done = upload.status === 'done';
  const sent = round.steps.find((s) => s.key === 'send').status === 'done';
  return (
    <section className="flex flex-col items-start gap-5 border border-ink bg-paper p-7">
      <p className="max-w-prose leading-relaxed normal-case">
        {done
          ? uploadedText(upload, sent)
          : 'Træk et udtræk af shows fra SystemOne, og upload det. Trinnet er godkendt, når du trykker "OK" i importen.'}
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <Button as={Link} to="/shows/import" variant={done ? 'ghost' : 'primary'}>
          {done ? 'Importér nyt udtræk' : 'Importér udtræk'} <span aria-hidden="true">→</span>
        </Button>
        {/* Et manglende show lader et nyt udtræk opdatere runden uden at starte forfra */}
        {done && !sent && (
          <Link to="/opgaver/ret" className="underline underline-offset-4 hover:bg-mint normal-case">
            Meld et manglende show →
          </Link>
        )}
      </div>
    </section>
  );
}
