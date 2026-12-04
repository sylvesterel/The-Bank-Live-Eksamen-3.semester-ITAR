// logo.png er varianten til mørk baggrund (lys øverste bjælke); logoet står altid på mørkt.
export default function Logo({ className = '' }) {
  return <img src="/logo.png" alt="The Back Office" className={`h-auto ${className}`} />;
}
