import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/service";
import { DemandRoute, Placement, SspConnection } from "../api/types";
import { FormCard } from "../components/FormCard";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function RoutesPage() {
  const { token } = useAuth();
  const [routes, setRoutes] = useState<DemandRoute[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [connections, setConnections] = useState<SspConnection[]>([]);
  const [form, setForm] = useState({ name: "Primary Route", priority: 1, trafficPercent: 100, allowlistedDomains: "publisher.example" });

  async function load() {
    if (!token) return;
    const [routeRes, placementRes, connectionRes] = await Promise.all([
      api.routes(token),
      api.placements(token),
      api.sspConnections(token)
    ]);
    setRoutes(routeRes.data);
    setPlacements(placementRes.data);
    setConnections(connectionRes.data);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || placements.length === 0 || connections.length === 0) return;
    await api.createRoute(token, {
      organizationId: placements[0].organizationId,
      placementId: placements[0].id,
      sspConnectionId: connections[0].id,
      name: form.name,
      priority: Number(form.priority),
      routeMode: "PRIMARY",
      status: "ACTIVE",
      trafficPercent: Number(form.trafficPercent),
      allowlistedDomains: form.allowlistedDomains.split(",").map((item) => item.trim()).filter(Boolean),
      blocklistedDomains: []
    });
    await load();
  }

  return (
    <div className="page-grid">
      <FormCard title="Routing Rules" description="Enable, disable, and prioritize downstream SSP routes.">
        <form className="form-grid route-form" onSubmit={handleSubmit}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Route name" />
          <input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} placeholder="Priority" />
          <input type="number" value={form.trafficPercent} onChange={(e) => setForm({ ...form, trafficPercent: Number(e.target.value) })} placeholder="Traffic %" />
          <input value={form.allowlistedDomains} onChange={(e) => setForm({ ...form, allowlistedDomains: e.target.value })} placeholder="Allowlisted domains" />
          <button className="button" disabled={placements.length === 0 || connections.length === 0}>Create route</button>
        </form>
      </FormCard>
      <TableCard title="Active Routes">
        <table>
          <thead><tr><th>Name</th><th>Placement</th><th>SSP</th><th>Priority</th><th>Traffic</th><th>Status</th><th /></tr></thead>
          <tbody>
            {routes.map((route) => (
              <tr key={route.id}>
                <td>{route.name}</td>
                <td>{route.placement?.code}</td>
                <td>{route.sspConnection?.code}</td>
                <td>{route.priority}</td>
                <td>{route.trafficPercent}%</td>
                <td>{route.status}</td>
                <td><button className="button ghost" onClick={async () => { if (!token) return; await api.toggleRoute(token, route.id); await load(); }}>Toggle</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
