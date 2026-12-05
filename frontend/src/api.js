// blockers (409 ErrorWithBlockers) står også i beskeden, så enhver fejlvisning siger, hvad der mangler.
export class ApiError extends Error {
  constructor(status, code, message, blockers = []) {
    super(blockers.length ? `${message} ${blockers.join('. ')}.` : message);
    this.status = status;
    this.code = code;
    this.blockers = blockers;
  }
}

// /api/me og /api/auth/* viser selv fejlen; ellers ville login-siden redirecte til sig selv.
const handlesOwn401 = (path) => path === '/api/me' || path.startsWith('/api/auth/');

// En fil (Blob) sendes rå med kalderens contentType; alt andet sendes som JSON.
export async function api(path, { method = 'GET', body, contentType } = {}) {
  const raw = body instanceof Blob;
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': raw ? contentType : 'application/json' },
      body: raw || body === undefined ? body : JSON.stringify(body),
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
    data?.error?.blockers,
  );
}

// Typen afgøres af filendelsen, fordi file.type er tom eller forkert for .csv på Windows.
const fileTypes = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export async function uploadFile(path, file) {
  const contentType = fileTypes[file.name.split('.').pop().toLowerCase()];
  if (!contentType) throw new Error('Vælg en .xlsx- eller .csv-fil.');
  return api(path, { method: 'POST', body: file, contentType });
}
