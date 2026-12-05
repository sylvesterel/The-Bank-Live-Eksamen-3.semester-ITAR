import { Link } from 'react-router';
import Button from '../Button.jsx';

export default function UploadStep() {
  return (
    <section className="flex flex-col items-start gap-5 border border-ink bg-paper p-7">
      <p className="max-w-prose leading-relaxed normal-case">
        Træk et udtræk af shows fra SystemOne, og upload det. Trinnet er godkendt, når du trykker "OK" i importen.
      </p>
      <Button as={Link} to="/shows/import">
        Importér udtræk <span aria-hidden="true">→</span>
      </Button>
    </section>
  );
}
