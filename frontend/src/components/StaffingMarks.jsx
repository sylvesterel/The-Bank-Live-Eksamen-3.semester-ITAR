import AnswerState from './AnswerState.jsx';
import { showAnchor, StaffingState } from './StaffingShow.jsx';
import Tag from './Tag.jsx';

// Et show, der ikke er sendt til produktion, har ingen bemanding endnu. Det er ikke en fejl og står derfor stille.
export function ShowStaffingState({ state }) {
  return state ? <StaffingState state={state} /> : <Tag look="idle">Ikke i produktion</Tag>;
}

// Et show i produktion åbnes i bemandingen, hvor svarene kan følges op; ellers på showsiden.
export const staffingHref = (show) => (show.state ? `/bemanding/${show.artistId}#${showAnchor(show.id)}` : `/shows/${show.id}`);

// "Kan ikke" først, fordi den kræver en afløser; "Kan" sidst, fordi den er færdig.
export const answerOrder = ['declined', 'awaiting', 'assumed', 'unsent', 'accepted'];

// Antal freelancere per svar som tal og mærke, fx "2 □ Ledig (intet svar)". Nuller udelades. quiet er til historik,
// hvor "Kan ikke" ikke kræver handling og derfor ikke er alert.
export function AnswerCounts({ answers, quiet = false }) {
  const shown = answerOrder.filter((state) => answers[state] > 0);
  if (shown.length === 0) return <span className="text-muted">–</span>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1.5">
      {shown.map((state) => (
        <span key={state} className="flex items-center gap-1.5">
          {answers[state]} <AnswerState state={state} quiet={quiet} />
        </span>
      ))}
    </span>
  );
}
