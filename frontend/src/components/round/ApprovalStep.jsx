import { dueText } from '../../format.js';
import ArtistReview from '../ArtistReview.jsx';
import { awaitsApproval } from './ApproveRound.jsx';
import SendStep from './SendStep.jsx';

// Trin 2 i en automatisk runde: før godkendelsen ændringerne artist for artist, bagefter hvem der fik dem.
export default function ApprovalStep({ round, onChanged }) {
  if (awaitsApproval(round)) return <ArtistReview round={round} onChanged={onChanged} />;
  const { approvedBy, approvedAt } = round.steps.find((s) => s.key === 'send');
  return (
    <>
      {approvedAt && (
        <p className="normal-case">
          Godkendt{approvedBy && ` af ${approvedBy.name}`}, {dueText(approvedAt)}, og sendt til agenterne.
        </p>
      )}
      <SendStep round={round} onChanged={onChanged} />
    </>
  );
}
