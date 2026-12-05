import { Link } from 'react-router';
import { dueText } from '../../format.js';
import Button from '../Button.jsx';

// Efter upload er runden låst: et nyt udtræk starter den forfra, eller åbner en ny runde, når den er sendt.
function uploadedText(round, upload) {
  const sent = round.steps.find((s) => s.key === 'send').status === 'done';
  const by = upload.approvedBy ? ` af ${upload.approvedBy.name}` : '';
  return `Udtrækket er uploadet ${dueText(upload.approvedAt)}${by}. ${sent ? 'Et nyt udtræk åbner en ny runde.' : 'Et nyt udtræk starter runden forfra.'}`;
}

export default function UploadStep({ round }) {
  const upload = round.steps.find((s) => s.key === 'upload');
  const done = upload.status === 'done';
  return (
    <section className="flex flex-col items-start gap-5 border border-ink bg-paper p-7">
      <p className="max-w-prose leading-relaxed normal-case">
        {done
          ? uploadedText(round, upload)
          : 'Træk et udtræk af shows fra SystemOne, og upload det. Trinnet er godkendt, når du trykker "OK" i importen.'}
      </p>
      <Button as={Link} to="/shows/import" variant={done ? 'ghost' : 'primary'}>
        {done ? 'Importér nyt udtræk' : 'Importér udtræk'} <span aria-hidden="true">→</span>
      </Button>
    </section>
  );
}
