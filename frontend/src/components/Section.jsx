export default function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-5 border border-ink bg-paper p-7">
      <h2 className="font-display text-2xl font-semibold tracking-[-.03em] normal-case">{title}</h2>
      {children}
    </section>
  );
}
