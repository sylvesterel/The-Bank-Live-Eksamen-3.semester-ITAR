// Den eneste ramme på siden. Uden titel navngives den med label, så skærmlæsere stadig kan finde den.
export default function Section({ title, label, children }) {
  return (
    <section aria-label={title ? undefined : label} className="flex flex-col gap-5 border border-ink bg-paper p-7">
      {title && <h2 className="font-display text-2xl font-semibold tracking-display normal-case">{title}</h2>}
      {children}
    </section>
  );
}
