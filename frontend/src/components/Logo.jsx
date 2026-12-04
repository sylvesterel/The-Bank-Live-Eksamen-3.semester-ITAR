// Tekst i stedet for billede, så logoet bruger appens egen Inter Tight.
// Logoet står altid på mørk baggrund, derfor er den øverste bjælke lys.
export default function Logo({ className = '' }) {
  return (
    <p
      role="img"
      aria-label="The Back Office"
      className={`flex flex-col items-start gap-[.12em] font-display leading-none font-extrabold tracking-[-.02em] uppercase ${className}`}
    >
      <span className="bg-paper pt-[.1em] pr-[.4em] pb-[.06em] pl-[1em] whitespace-nowrap text-ink">
        The Back<sup className="relative top-[.1em] align-top text-[.35em] leading-none">™</sup>
      </span>
      <span className="bg-mint pt-[.1em] pr-[.15em] pb-[.06em] pl-[1em] whitespace-nowrap text-ink">Office</span>
    </p>
  );
}
