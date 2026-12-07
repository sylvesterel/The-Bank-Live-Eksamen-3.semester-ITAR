// Lists that grow without limit come one page at a time (004 FR-008). The total comes with the page from the same
// query, so a page is one round trip. TOTAL is appended to a SELECT list; page() strips it from the rows.
export const TOTAL = 'count(*) OVER ()::int AS "_total"';

// ponytail: an offset past the last row returns no rows and so a total of 0; the client starts over on page 1 when a
// filter changes, so it only happens on a stale link.
export function page(rows) {
  const items = rows.map((row) => {
    const item = { ...row };
    delete item._total;
    return item;
  });
  return { items, total: rows[0]?._total ?? 0 };
}

// Free text as an ILIKE pattern: % and _ in the text are literal, and the text is always a parameter (constitution III)
export const likePattern = (q) => (q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null);
