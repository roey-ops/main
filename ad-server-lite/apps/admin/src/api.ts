const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000';

async function call(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `request failed (${res.status})`);
  }
  return body;
}

export const api = {
  getPlacements: (token: string) => call('/admin/placements', token),
  createPlacement: (token: string, payload: unknown) =>
    call('/admin/placements', token, { method: 'POST', body: JSON.stringify(payload) }),
  updatePlacement: (token: string, id: string, payload: unknown) =>
    call(`/admin/placements/${id}`, token, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePlacement: (token: string, id: string) =>
    call(`/admin/placements/${id}`, token, { method: 'DELETE' }),

  getDemandEndpoints: (token: string) => call('/admin/demand-endpoints', token),
  createDemandEndpoint: (token: string, payload: unknown) =>
    call('/admin/demand-endpoints', token, { method: 'POST', body: JSON.stringify(payload) }),
  updateDemandEndpoint: (token: string, id: string, payload: unknown) =>
    call(`/admin/demand-endpoints/${id}`, token, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDemandEndpoint: (token: string, id: string) =>
    call(`/admin/demand-endpoints/${id}`, token, { method: 'DELETE' }),

  getRouting: (token: string) => call('/admin/routing', token),
  saveRouting: (token: string, placementId: string, demandIds: string[]) =>
    call(`/admin/routing/${placementId}`, token, {
      method: 'PUT',
      body: JSON.stringify({ demand_ids: demandIds }),
    }),

  getGlobalControls: (token: string) => call('/admin/global-controls', token),
  saveGlobalControls: (token: string, payload: unknown) =>
    call('/admin/global-controls', token, { method: 'PUT', body: JSON.stringify(payload) }),

  apply: (token: string) => call('/admin/apply', token, { method: 'POST' }),
  testDemand: (token: string, payload: unknown) =>
    call('/admin/test-demand', token, { method: 'POST', body: JSON.stringify(payload) }),
};
