import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { DemandEndpoint, GlobalControls, Placement } from './types';

type Tab = 'placements' | 'demands' | 'routing' | 'global';

const defaultPlacement: Placement = {
  placement_id: '',
  name: '',
  allowed_domains: [],
  mode: 'waterfall',
  freq_cap_per_day: 3,
  per_ip_ratelimit: { refill_per_sec: 20, burst: 30 },
  per_placement_ratelimit: { refill_per_sec: 100, burst: 120 },
};

const defaultDemand: DemandEndpoint = {
  demand_id: '',
  name: '',
  vast_url_template: '',
  timeout_ms: 250,
  priority: 1,
  qps_limit: { refill_per_sec: 10, burst: 10 },
  daily_cap: 1000,
  max_concurrent: 10,
  allowed_hosts: [],
};

export function App() {
  const [token, setToken] = useState(localStorage.getItem('admin_token') || '');
  const [tab, setTab] = useState<Tab>('placements');
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [demands, setDemands] = useState<DemandEndpoint[]>([]);
  const [routing, setRouting] = useState<Record<string, string[]>>({});
  const [globalControls, setGlobalControls] = useState<GlobalControls | null>(null);
  const [placementForm, setPlacementForm] = useState<Placement>(defaultPlacement);
  const [demandForm, setDemandForm] = useState<DemandEndpoint>(defaultDemand);
  const [selectedPlacement, setSelectedPlacement] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState<string>('');

  const selectedRoute = useMemo(() => routing[selectedPlacement] || [], [routing, selectedPlacement]);

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('admin_token', token);
    void loadAll();
  }, [token]);

  async function loadAll() {
    try {
      setError('');
      const [p, d, r, g] = await Promise.all([
        api.getPlacements(token),
        api.getDemandEndpoints(token),
        api.getRouting(token),
        api.getGlobalControls(token),
      ]);
      setPlacements((p?.items || []) as Placement[]);
      setDemands((d?.items || []) as DemandEndpoint[]);
      setRouting((r?.routing || {}) as Record<string, string[]>);
      setGlobalControls(g?.global_controls || g);
      if (!selectedPlacement && p?.items?.length) {
        setSelectedPlacement(p.items[0].placement_id);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function savePlacement() {
    if (!placementForm.placement_id || !placementForm.name) {
      setError('placement_id and name are required');
      return;
    }

    if (!placementForm.allowed_domains.length) {
      setError('at least one allowed domain is required');
      return;
    }

    try {
      setError('');
      const exists = placements.some((p) => p.placement_id === placementForm.placement_id);
      if (exists) {
        await api.updatePlacement(token, placementForm.placement_id, placementForm);
      } else {
        await api.createPlacement(token, placementForm);
      }
      setFeedback('placement saved');
      setPlacementForm(defaultPlacement);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function saveDemand() {
    if (!demandForm.demand_id || !demandForm.vast_url_template) {
      setError('demand_id and vast_url_template are required');
      return;
    }
    if (!demandForm.vast_url_template.includes('{placement_id}')) {
      setError('vast_url_template must include {placement_id}');
      return;
    }

    try {
      setError('');
      const exists = demands.some((d) => d.demand_id === demandForm.demand_id);
      if (exists) {
        await api.updateDemandEndpoint(token, demandForm.demand_id, demandForm);
      } else {
        await api.createDemandEndpoint(token, demandForm);
      }
      setFeedback('demand endpoint saved');
      setDemandForm(defaultDemand);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onApply() {
    try {
      setError('');
      const res = await api.apply(token);
      setFeedback(`applied runtime config (version ${res.version})`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onTestDemand(demandId: string) {
    try {
      setError('');
      const res = await api.testDemand(token, {
        demand_id: demandId,
        sample_params: { placement_id: selectedPlacement || 'test' },
      });
      setTestResult(JSON.stringify(res, null, 2));
    } catch (err) {
      setError((err as Error).message);
      setTestResult('');
    }
  }

  async function onSaveRouting() {
    if (!selectedPlacement) return;
    try {
      setError('');
      await api.saveRouting(token, selectedPlacement, selectedRoute);
      setFeedback('routing saved');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function saveGlobal() {
    if (!globalControls) return;
    try {
      setError('');
      await api.saveGlobalControls(token, globalControls);
      setFeedback('global controls saved');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function reorderRoute(fromIndex: number, toIndex: number) {
    const copy = [...selectedRoute];
    const [item] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, item);
    setRouting({ ...routing, [selectedPlacement]: copy });
  }

  return (
    <div className="min-h-screen bg-bg">
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <div className="panel flex flex-wrap items-end gap-3">
          <div className="min-w-[280px] flex-1">
            <label className="text-xs font-semibold text-slate-600">Admin bearer token</label>
            <input
              className="input"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ADMIN_TOKEN"
            />
          </div>
          <button className="btn" onClick={loadAll}>
            Refresh
          </button>
          <button className="btn" onClick={onApply}>
            Publish / Apply
          </button>
        </div>

        {feedback && <div className="rounded border border-emerald-300 bg-emerald-50 p-2 text-sm">{feedback}</div>}
        {error && <div className="rounded border border-rose-300 bg-rose-50 p-2 text-sm">{error}</div>}

        <div className="flex gap-2">
          {(['placements', 'demands', 'routing', 'global'] as Tab[]).map((name) => (
            <button
              key={name}
              className={tab === name ? 'btn' : 'btn-secondary'}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === 'placements' && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="panel space-y-2">
              <h2 className="font-semibold">Create / Edit Placement</h2>
              <input
                className="input"
                placeholder="placement_id"
                value={placementForm.placement_id}
                onChange={(e) => setPlacementForm({ ...placementForm, placement_id: e.target.value })}
              />
              <input
                className="input"
                placeholder="name"
                value={placementForm.name}
                onChange={(e) => setPlacementForm({ ...placementForm, name: e.target.value })}
              />
              <input
                className="input"
                placeholder="allowed domains (comma separated)"
                value={placementForm.allowed_domains.join(',')}
                onChange={(e) =>
                  setPlacementForm({
                    ...placementForm,
                    allowed_domains: e.target.value.split(',').map((d) => d.trim()).filter(Boolean),
                  })
                }
              />
              <input
                className="input"
                type="number"
                min={1}
                max={1000}
                placeholder="freq cap per day"
                value={placementForm.freq_cap_per_day}
                onChange={(e) => setPlacementForm({ ...placementForm, freq_cap_per_day: Number(e.target.value) })}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input"
                  type="number"
                  value={placementForm.per_ip_ratelimit?.refill_per_sec || 1}
                  onChange={(e) =>
                    setPlacementForm({
                      ...placementForm,
                      per_ip_ratelimit: {
                        ...(placementForm.per_ip_ratelimit || { burst: 1, refill_per_sec: 1 }),
                        refill_per_sec: Number(e.target.value),
                      },
                    })
                  }
                  placeholder="placement ip refill"
                />
                <input
                  className="input"
                  type="number"
                  value={placementForm.per_ip_ratelimit?.burst || 1}
                  onChange={(e) =>
                    setPlacementForm({
                      ...placementForm,
                      per_ip_ratelimit: {
                        ...(placementForm.per_ip_ratelimit || { burst: 1, refill_per_sec: 1 }),
                        burst: Number(e.target.value),
                      },
                    })
                  }
                  placeholder="placement ip burst"
                />
                <input
                  className="input"
                  type="number"
                  value={placementForm.per_placement_ratelimit?.refill_per_sec || 1}
                  onChange={(e) =>
                    setPlacementForm({
                      ...placementForm,
                      per_placement_ratelimit: {
                        ...(placementForm.per_placement_ratelimit || { burst: 1, refill_per_sec: 1 }),
                        refill_per_sec: Number(e.target.value),
                      },
                    })
                  }
                  placeholder="placement refill"
                />
                <input
                  className="input"
                  type="number"
                  value={placementForm.per_placement_ratelimit?.burst || 1}
                  onChange={(e) =>
                    setPlacementForm({
                      ...placementForm,
                      per_placement_ratelimit: {
                        ...(placementForm.per_placement_ratelimit || { burst: 1, refill_per_sec: 1 }),
                        burst: Number(e.target.value),
                      },
                    })
                  }
                  placeholder="placement burst"
                />
              </div>
              <button className="btn" onClick={savePlacement}>
                Save Placement
              </button>
            </div>

            <div className="panel">
              <h2 className="mb-2 font-semibold">Placements</h2>
              <div className="space-y-2">
                {placements.map((placement) => (
                  <div key={placement.placement_id} className="rounded border border-line p-2 text-sm">
                    <div className="font-medium">{placement.placement_id}</div>
                    <div>{placement.name}</div>
                    <div className="text-xs text-slate-600">{placement.allowed_domains.join(', ')}</div>
                    <div className="text-xs text-slate-600">
                      cap/day: {placement.freq_cap_per_day}, ip rl:{' '}
                      {placement.per_ip_ratelimit
                        ? `${placement.per_ip_ratelimit.refill_per_sec}/${placement.per_ip_ratelimit.burst}`
                        : 'global'}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button className="btn-secondary" onClick={() => setPlacementForm(placement)}>
                        Edit
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={async () => {
                          await api.deletePlacement(token, placement.placement_id);
                          await loadAll();
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'demands' && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="panel space-y-2">
              <h2 className="font-semibold">Create / Edit Demand</h2>
              <input
                className="input"
                placeholder="demand_id"
                value={demandForm.demand_id}
                onChange={(e) => setDemandForm({ ...demandForm, demand_id: e.target.value })}
              />
              <input
                className="input"
                placeholder="name"
                value={demandForm.name}
                onChange={(e) => setDemandForm({ ...demandForm, name: e.target.value })}
              />
              <input
                className="input"
                placeholder="vast_url_template"
                value={demandForm.vast_url_template}
                onChange={(e) => setDemandForm({ ...demandForm, vast_url_template: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input"
                  type="number"
                  value={demandForm.timeout_ms}
                  onChange={(e) => setDemandForm({ ...demandForm, timeout_ms: Number(e.target.value) })}
                  placeholder="timeout_ms"
                />
                <input
                  className="input"
                  type="number"
                  value={demandForm.priority}
                  onChange={(e) => setDemandForm({ ...demandForm, priority: Number(e.target.value) })}
                  placeholder="priority"
                />
                <input
                  className="input"
                  type="number"
                  value={demandForm.qps_limit.refill_per_sec}
                  onChange={(e) =>
                    setDemandForm({
                      ...demandForm,
                      qps_limit: { ...demandForm.qps_limit, refill_per_sec: Number(e.target.value) },
                    })
                  }
                  placeholder="qps refill"
                />
                <input
                  className="input"
                  type="number"
                  value={demandForm.qps_limit.burst}
                  onChange={(e) =>
                    setDemandForm({
                      ...demandForm,
                      qps_limit: { ...demandForm.qps_limit, burst: Number(e.target.value) },
                    })
                  }
                  placeholder="qps burst"
                />
                <input
                  className="input"
                  type="number"
                  value={demandForm.daily_cap}
                  onChange={(e) => setDemandForm({ ...demandForm, daily_cap: Number(e.target.value) })}
                  placeholder="daily cap"
                />
                <input
                  className="input"
                  type="number"
                  value={demandForm.max_concurrent}
                  onChange={(e) => setDemandForm({ ...demandForm, max_concurrent: Number(e.target.value) })}
                  placeholder="max concurrent"
                />
              </div>
              <input
                className="input"
                placeholder="allowed_hosts (comma separated)"
                value={demandForm.allowed_hosts.join(',')}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    allowed_hosts: e.target.value.split(',').map((d) => d.trim()).filter(Boolean),
                  })
                }
              />
              <button className="btn" onClick={saveDemand}>
                Save Demand
              </button>
            </div>

            <div className="panel">
              <h2 className="mb-2 font-semibold">Demand Endpoints</h2>
              <div className="space-y-2">
                {demands.map((demand) => (
                  <div key={demand.demand_id} className="rounded border border-line p-2 text-sm">
                    <div className="font-medium">{demand.demand_id}</div>
                    <div>{demand.name}</div>
                    <div className="text-xs text-slate-600 break-all">{demand.vast_url_template}</div>
                    <div className="mt-2 flex gap-2">
                      <button className="btn-secondary" onClick={() => setDemandForm(demand)}>
                        Edit
                      </button>
                      <button className="btn-secondary" onClick={() => void onTestDemand(demand.demand_id)}>
                        Test Demand Tag
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={async () => {
                          await api.deleteDemandEndpoint(token, demand.demand_id);
                          await loadAll();
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {testResult && (
                <pre className="mt-2 overflow-auto rounded bg-slate-900 p-2 text-xs text-slate-100">{testResult}</pre>
              )}
            </div>
          </div>
        )}

        {tab === 'routing' && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="panel space-y-2">
              <h2 className="font-semibold">Placement Waterfall</h2>
              <select
                className="input"
                value={selectedPlacement}
                onChange={(e) => setSelectedPlacement(e.target.value)}
              >
                <option value="">Select placement</option>
                {placements.map((p) => (
                  <option key={p.placement_id} value={p.placement_id}>
                    {p.placement_id}
                  </option>
                ))}
              </select>
              <div className="space-y-2">
                {selectedRoute.map((demandId, idx) => (
                  <div
                    key={`${demandId}-${idx}`}
                    className="flex cursor-move items-center justify-between rounded border border-line bg-slate-50 p-2"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('from', String(idx))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const from = Number(e.dataTransfer.getData('from'));
                      reorderRoute(from, idx);
                    }}
                  >
                    <span>{demandId}</span>
                    <div className="flex gap-1">
                      <button className="btn-secondary" onClick={() => reorderRoute(idx, Math.max(0, idx - 1))}>
                        Up
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={() => reorderRoute(idx, Math.min(selectedRoute.length - 1, idx + 1))}
                      >
                        Down
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button className="btn" onClick={onSaveRouting}>
                Save Routing Order
              </button>
            </div>

            <div className="panel">
              <h2 className="mb-2 font-semibold">Available Demands</h2>
              <div className="space-y-2">
                {demands.map((d) => (
                  <div key={d.demand_id} className="flex items-center justify-between rounded border border-line p-2">
                    <span>{d.demand_id}</span>
                    <button
                      className="btn-secondary"
                      onClick={() => {
                        const chain = routing[selectedPlacement] || [];
                        if (!chain.includes(d.demand_id)) {
                          setRouting({ ...routing, [selectedPlacement]: [...chain, d.demand_id] });
                        }
                      }}
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'global' && globalControls && (
          <div className="panel space-y-2">
            <h2 className="font-semibold">Global Controls</h2>
            <div className="grid gap-2 md:grid-cols-3">
              <input
                className="input"
                type="number"
                value={globalControls.overall_deadline_ms}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, overall_deadline_ms: Number(e.target.value) })
                }
                placeholder="overall_deadline_ms"
              />
              <input
                className="input"
                type="number"
                value={globalControls.wrapper_depth_max}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, wrapper_depth_max: Number(e.target.value) })
                }
                placeholder="wrapper_depth_max"
              />
              <input
                className="input"
                type="number"
                value={globalControls.max_concurrent_fetches}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, max_concurrent_fetches: Number(e.target.value) })
                }
                placeholder="max_concurrent_fetches"
              />
              <input
                className="input"
                type="number"
                value={globalControls.cb_failure_threshold}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, cb_failure_threshold: Number(e.target.value) })
                }
                placeholder="cb_failure_threshold"
              />
              <input
                className="input"
                type="number"
                value={globalControls.cb_cooldown_ms}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, cb_cooldown_ms: Number(e.target.value) })
                }
                placeholder="cb_cooldown_ms"
              />
              <input
                className="input"
                type="number"
                value={globalControls.cb_half_open_probes}
                onChange={(e) =>
                  setGlobalControls({ ...globalControls, cb_half_open_probes: Number(e.target.value) })
                }
                placeholder="cb_half_open_probes"
              />
              <input
                className="input"
                type="number"
                value={globalControls.per_ip_ratelimit.refill_per_sec}
                onChange={(e) =>
                  setGlobalControls({
                    ...globalControls,
                    per_ip_ratelimit: {
                      ...globalControls.per_ip_ratelimit,
                      refill_per_sec: Number(e.target.value),
                    },
                  })
                }
                placeholder="global ip refill"
              />
              <input
                className="input"
                type="number"
                value={globalControls.per_ip_ratelimit.burst}
                onChange={(e) =>
                  setGlobalControls({
                    ...globalControls,
                    per_ip_ratelimit: {
                      ...globalControls.per_ip_ratelimit,
                      burst: Number(e.target.value),
                    },
                  })
                }
                placeholder="global ip burst"
              />
              <input
                className="input"
                type="number"
                value={globalControls.per_placement_ratelimit.refill_per_sec}
                onChange={(e) =>
                  setGlobalControls({
                    ...globalControls,
                    per_placement_ratelimit: {
                      ...globalControls.per_placement_ratelimit,
                      refill_per_sec: Number(e.target.value),
                    },
                  })
                }
                placeholder="global placement refill"
              />
              <input
                className="input"
                type="number"
                value={globalControls.per_placement_ratelimit.burst}
                onChange={(e) =>
                  setGlobalControls({
                    ...globalControls,
                    per_placement_ratelimit: {
                      ...globalControls.per_placement_ratelimit,
                      burst: Number(e.target.value),
                    },
                  })
                }
                placeholder="global placement burst"
              />
            </div>
            <button className="btn" onClick={saveGlobal}>
              Save Global Controls
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
