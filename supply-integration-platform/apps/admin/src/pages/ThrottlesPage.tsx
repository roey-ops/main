import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/service";
import { Placement, SupplySource, ThrottleRule } from "../api/types";
import { FormCard } from "../components/FormCard";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function ThrottlesPage() {
  const { token } = useAuth();
  const [rules, setRules] = useState<ThrottleRule[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [sources, setSources] = useState<SupplySource[]>([]);
  const [form, setForm] = useState({ name: "Placement throttle", requestsPerMin: 300, burstLimit: 30, allowlist: "publisher.example" });

  async function load() {
    if (!token) return;
    const [ruleRes, placementRes, sourceRes] = await Promise.all([
      api.throttleRules(token),
      api.placements(token),
      api.supplySources(token)
    ]);
    setRules(ruleRes.data);
    setPlacements(placementRes.data);
    setSources(sourceRes.data);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || placements.length === 0 || sources.length === 0) return;
    await api.createThrottleRule(token, {
      organizationId: placements[0].organizationId,
      placementId: placements[0].id,
      supplySourceId: sources[0].id,
      name: form.name,
      scope: "PLACEMENT",
      status: "ACTIVE",
      requestsPerMin: Number(form.requestsPerMin),
      burstLimit: Number(form.burstLimit),
      allowlist: form.allowlist.split(",").map((item) => item.trim()).filter(Boolean),
      blocklist: []
    });
    await load();
  }

  return (
    <div className="page-grid">
      <FormCard title="Traffic Controls" description="Define allowlists, blocklists, and request ceilings.">
        <form className="form-grid" onSubmit={handleSubmit}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rule name" />
          <input type="number" value={form.requestsPerMin} onChange={(e) => setForm({ ...form, requestsPerMin: Number(e.target.value) })} placeholder="Requests per min" />
          <input type="number" value={form.burstLimit} onChange={(e) => setForm({ ...form, burstLimit: Number(e.target.value) })} placeholder="Burst limit" />
          <input value={form.allowlist} onChange={(e) => setForm({ ...form, allowlist: e.target.value })} placeholder="Allowlist" />
          <button className="button" disabled={placements.length === 0 || sources.length === 0}>Create throttle rule</button>
        </form>
      </FormCard>
      <TableCard title="Throttle Rules">
        <table>
          <thead><tr><th>Name</th><th>Scope</th><th>Status</th><th>RPM</th><th>Burst</th><th>Allowlist</th></tr></thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id}>
                <td>{rule.name}</td>
                <td>{rule.scope}</td>
                <td>{rule.status}</td>
                <td>{rule.requestsPerMin}</td>
                <td>{rule.burstLimit}</td>
                <td>{rule.allowlist.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
