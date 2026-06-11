async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `${method} ${url} failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
};

export const PRIORITIES = ['urgent', 'high', 'medium', 'low'];
export const PRIORITY_COLOR = {
  urgent: 'red',
  high: 'orange',
  medium: 'blue',
  low: 'gray',
};
export const EPIC_COLORS = ['blue', 'purple', 'green', 'orange', 'pink', 'teal'];
