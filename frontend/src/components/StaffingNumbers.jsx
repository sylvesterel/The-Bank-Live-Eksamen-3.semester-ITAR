import { Link } from 'react-router';
import AnswerState from './AnswerState.jsx';
import { StaffingState } from './StaffingShow.jsx';

// "Mine" er artister, hvor brugeren er produktionsansvarlig. Reglen står her, så Bemanding og Overblik tæller ens.
export const mineOf = (artists, me) => artists.filter((a) => a.production?.id === me.id);

const toList = '/bemanding?vis=mine';
const toAnswers = (answers) => `/bemanding/svar?mine=true&svar=${answers}`;

// [tal fra GET /staffing, mærke, enhed, link til det filtrerede]. "Afventer" og "Ledig (intet svar)" er begge "mangler
// svar" i matrixen, fordi fristen kun kendes på serveren (004 research 4). Svarene tælles per show, så én freelancer på
// fem shows er fem svar; enheden er derfor "svar", ikke personer.
const figures = [
  ['shows', 'approve', <StaffingState state="approve" />, 'shows', toList],
  ['shows', 'send', <StaffingState state="send" />, 'shows', toList],
  ['shows', 'replace', <StaffingState state="replace" />, 'shows', toAnswers('declined')],
  ['answers', 'awaiting', <AnswerState state="awaiting" />, 'svar', toAnswers('missing')],
  ['answers', 'assumed', <AnswerState state="assumed" />, 'svar', toAnswers('missing')],
];

// Hvad der venter i bemandingen for mine artister (004 FR-007). Kun "Find afløser" er alert, og kun når den er der;
// et tal på nul udelades, så det, der står, er det, der venter.
export default function StaffingNumbers({ artists }) {
  const shown = figures
    .map(([group, key, mark, unit, to]) => ({ key, mark, unit, to, n: artists.reduce((sum, a) => sum + a[group][key], 0) }))
    .filter((f) => f.n > 0);

  if (shown.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Intet venter i bemandingen for dine artister.</p>;
  }
  return (
    <ul aria-label="Mine artister i bemandingen" className="flex flex-wrap gap-x-7 gap-y-3">
      {shown.map((f) => (
        <li key={f.key}>
          <Link to={f.to} className="flex items-center gap-2.5 normal-case hover:bg-mint">
            <span className="font-display text-2xl font-semibold">{f.n}</span>
            <span className="flex flex-col items-start gap-1">
              {f.mark}
              <span className="text-label text-muted">{f.unit}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
