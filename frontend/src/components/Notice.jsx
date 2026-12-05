import { useLocation } from 'react-router';

// Kvittering efter gem eller godkendelse. Elementet står der altid, så skærmlæsere hører, når teksten skifter.
export default function Notice({ children }) {
  return (
    <p role="status" className={children ? 'self-start bg-mint px-2 py-1 normal-case' : 'sr-only'}>
      {children}
    </p>
  );
}

// Kvitteringen fra siden, der navigerede hertil: navigate(to, { state: { notice } }).
export function NavigationNotice() {
  return <Notice>{useLocation().state?.notice}</Notice>;
}
