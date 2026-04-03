import { useEffect, useState } from "react";
import { api } from "../api/service";
import { HealthEvent, SupplySource } from "../api/types";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function SyncStatusPage() {
  const { token } = useAuth();
  const [sources, setSources] = useState<SupplySource[]>([]);
  const [events, setEvents] = useState<HealthEvent[]>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([api.supplySources(token), api.healthEvents(token)]).then(([sourceRes, eventRes]) => {
      setSources(sourceRes.data);
      setEvents(eventRes.data);
    });
  }, [token]);

  return (
    <div className="page-grid">
      <TableCard title="Source Sync Status">
        <table>
          <thead><tr><th>Source</th><th>Status</th><th>Sync Status</th><th>Last Sync</th></tr></thead>
          <tbody>
            {sources.map((source) => (
              <tr key={source.id}>
                <td>{source.name}</td>
                <td>{source.status}</td>
                <td>{source.syncStatus}</td>
                <td>{source.lastSyncAt ? new Date(source.lastSyncAt).toLocaleString() : "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
      <TableCard title="Health Events">
        <table>
          <thead><tr><th>Time</th><th>Service</th><th>State</th><th>Message</th></tr></thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>{new Date(event.createdAt).toLocaleString()}</td>
                <td>{event.service}</td>
                <td>{event.state}</td>
                <td>{event.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
