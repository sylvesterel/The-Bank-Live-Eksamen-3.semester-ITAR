/* global document */
export const byId = (id) => document.getElementById(id);

// Text always goes in as text nodes, so nothing typed into a show can become markup
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

export const danishDate = (iso) => iso.split('-').reverse().join('.');

export function display(field, value) {
  if (value === null || value === undefined) return '(tom)';
  if (field === 'startDate' || field === 'endDate') return danishDate(value);
  if (field !== 'fee' && field !== 'breakeven') return value;
  const [whole, decimals] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimals === '00' ? '' : `,${decimals}`);
}

export async function send(method, path, body) {
  const res = await fetch(`/demo${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (res.ok) return res.status === 204 ? null : res.json();
  throw new Error((await res.json().catch(() => null))?.error?.message ?? 'Der skete en fejl');
}
