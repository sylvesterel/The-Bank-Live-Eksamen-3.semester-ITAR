import Button from './Button.jsx';

// Sidernes navigation under en lang liste (004 FR-008). Skjult, når alt står på én side; antallet står så stadig.
export default function Pager({ label, page, size, total, onPage }) {
  if (total === 0) return null;
  const pages = Math.ceil(total / size);
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, total);
  return (
    <nav aria-label={`Sider: ${label}`} className="flex flex-wrap items-center gap-3 text-muted normal-case">
      <span>{pages > 1 ? `${first}–${last} af ${total}` : `${total} i alt`}</span>
      {pages > 1 && (
        <span className="ml-auto flex items-center gap-3">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <span aria-hidden="true">←</span> Forrige
          </Button>
          <span>
            Side {page} af {pages}
          </span>
          <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Næste <span aria-hidden="true">→</span>
          </Button>
        </span>
      )}
    </nav>
  );
}
