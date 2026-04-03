import { useEffect, useState } from "react";
import { api } from "../api/service";
import { HealthEvent, Organization } from "../api/types";
import { StatCard } from "../components/StatCard";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function DashboardPage() {
  const { token } = useAuth();
  const [health, setHealth] = useState<{ counters: Record<string, number>; lastEvents: HealthEvent[] } | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([api.health(token), api.organizations(token)]).then(([healthData, orgData]) => {
      setHealth(healthData);
      setOrganizations(orgData.data);
    });
  }, [token]);

  return (
    <div className="page-grid">
      <section className="hero card">
        <div>
          <div className="eyebrow">Operations</div>
          <h1>Supply routing control plane</h1>
          <p className="muted">Monitor source syncs, placement inventory, PubMatic exports, and route status from a single admin surface.</p>
        </div>
      </section>
      <div className="stats-grid">
        <StatCard label="Supply Sources" value={health?.counters.supplySources ?? 0} />
        <StatCard label="Placements" value={health?.counters.placements ?? 0} />
        <StatCard label="Request Logs" value={health?.counters.requestLogs ?? 0} />
        <StatCard label="Organizations" value={organizations.length} />
      </div>
      <TableCard title="Recent Health Events">
        <table>
          <thead>
            <tr><th>Service</th><th>State</th><th>Severity</th><th>Message</th></tr>
          </thead>
          <tbody>
            {(health?.lastEvents ?? []).map((event) => (
              <tr key={event.id}>
                <td>{event.service}</td>
                <td>{event.state}</td>
                <td>{event.severity}</td>
                <td>{event.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
      <TableCard title="Organizations">
        <table>
          <thead>
            <tr><th>Name</th><th>Slug</th><th>Status</th><th>Users</th><th>Placements</th></tr>
          </thead>
          <tbody>
            {organizations.map((org) => (
              <tr key={org.id}>
                <td>{org.name}</td>
                <td>{org.slug}</td>
                <td>{org.status}</td>
                <td>{org._count?.users ?? 0}</td>
                <td>{org._count?.placements ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
