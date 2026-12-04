export default function PageHead({ title, num }) {
  return (
    <header className="flex items-end justify-between gap-6 pb-2">
      <h1 className="font-display text-[clamp(48px,7vw,104px)] leading-[.9] font-semibold tracking-[-.03em] normal-case">
        {title}
      </h1>
      <span className="text-[11px] text-muted">{num}</span>
    </header>
  );
}
