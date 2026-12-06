import { useLocation } from 'react-router';
import Breadcrumbs from './Breadcrumbs.jsx';
import { menuNum } from './Layout.jsx';

// Én titelstørrelse på alle sider, så man kan se, hvor man er, uden at sammenligne overskrifter.
// Nummeret udledes af menuen, så det aldrig kommer ud af trit med rækkefølgen dér.
// action er sidens primære handling, øverst til højre på linje med titlen. crumbs gives kun på undersider.
// meta er toplinjen under titlen med nøgledata og mærker.
export default function PageHead({ title, action, crumbs, meta }) {
  const num = menuNum(useLocation().pathname);
  return (
    <header className="flex flex-col gap-3">
      {crumbs && <Breadcrumbs crumbs={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="font-display text-title font-semibold tracking-display normal-case">
          {title}
        </h1>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {action}
          <span className="text-label text-muted">{num}</span>
        </div>
      </div>
      {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-lead normal-case">{meta}</div>}
    </header>
  );
}
