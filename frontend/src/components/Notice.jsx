import { useLocation } from 'react-router';

// Kvittering efter gem eller godkendelse. Uden children vises kvitteringen fra siden, der navigerede hertil
// (navigate(to, { state: { notice } })). Elementet står der altid, så skærmlæsere hører, når teksten skifter.
export default function Notice({ children }) {
  const fromNavigation = useLocation().state?.notice;
  const text = children || fromNavigation;
  return (
    <p role="status" className={text ? 'self-start bg-mint px-2 py-1 normal-case' : 'sr-only'}>
      {text}
    </p>
  );
}
