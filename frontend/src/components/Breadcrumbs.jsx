import { Fragment } from 'react';
import { Link } from 'react-router';

// crumbs er [sti, tekst]-par fra øverste niveau og ned til forældresiden.
export default function Breadcrumbs({ crumbs }) {
  return (
    <nav aria-label="Brødkrumme" className="text-label text-muted">
      <span aria-hidden="true">← </span>
      {crumbs.map(([to, label], i) => (
        <Fragment key={to}>
          {i > 0 && ' / '}
          <Link to={to} className="hover:text-ink">
            {label}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}
