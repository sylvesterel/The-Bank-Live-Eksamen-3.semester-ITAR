export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// /api/me og /api/auth/* viser selv fejlen; ellers ville login-siden redirecte til sig selv.
const handlesOwn401 = (path) => path === '/api/me' || path.startsWith('/api/auth/');

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network', 'Kunne ikke kontakte serveren. Prøv igen.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  if (res.status === 401 && !handlesOwn401(path)) window.location.assign('/login');
  throw new ApiError(
    res.status,
    data?.error?.code ?? 'unknown',
    data?.error?.message ?? 'Noget gik galt. Prøv igen.',
  );
}
