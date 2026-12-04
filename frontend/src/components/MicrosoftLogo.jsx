export default function MicrosoftLogo({ className = '' }) {
  return (
    <svg viewBox="0 0 21 21" aria-hidden="true" className={className}>
      <rect width="10" height="10" className="fill-ms-red" />
      <rect x="11" width="10" height="10" className="fill-ms-green" />
      <rect y="11" width="10" height="10" className="fill-ms-blue" />
      <rect x="11" y="11" width="10" height="10" className="fill-ms-yellow" />
    </svg>
  );
}
