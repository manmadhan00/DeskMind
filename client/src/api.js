const KEY = "deskmind.session";
export const session = { get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set: (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, clear: () => { try { localStorage.removeItem(KEY); } catch {} } };
export async function api(path, { method = "GET", body } = {}) {
  const s = session.get();
  const r = await fetch(`/api${path}`, { method, headers: { "content-type": "application/json", ...(s?.token ? { authorization: `Bearer ${s.token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && s) { session.clear(); location.reload(); }
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
}
