import { useLocation } from 'react-router';
import Breadcrumbs from './Breadcrumbs.jsx';
import { menuNum } from './Layout.jsx';

const titleStyles = {
  // Oversigts- og detaljesider: titlen er sidens personlighed.
  large: 'text-[clamp(48px,7vw,104px)] leading-[.9]',
  // Arbejds- og redigeringssider: arbejdet skal starte højt på skærmen.
  compact: 'text-4xl leading-none',
};

// Nummeret udledes af menuen, så det aldrig kommer ud af trit med rækkefølgen dér.
// action er sidens primære handling, øverst til højre på linje med titlen. crumbs gives kun på undersider.
export default function PageHead({ title, compact = false, action, crumbs }) {
  const num = menuNum(useLocation().pathname);
  return (
    <header className="flex flex-col gap-2 pb-2">
      {crumbs && <Breadcrumbs crumbs={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className={`font-display font-semibold tracking-[-.03em] normal-case ${titleStyles[compact ? 'compact' : 'large']}`}>
          {title}
        </h1>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {action}
          <span className="text-label text-muted">{num}</span>
        </div>
      </div>
    </header>
  );
}
