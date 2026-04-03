import { useEffect, useState } from "react";
import { api } from "../api/service";
import { SupplySource } from "../api/types";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function SupplySourcesPage() {
  const { token } = useAuth();
  const [sources, setSources] = useState<SupplySource[]>([]);

  async function load() {
    if (!token) return;
    const response = await api.supplySources(token);
    setSources(response.data);
  }

  useEffect(() => {
    load();
  }, [token]);

  return (
    <TableCard title="Supply Sources" action={<button className="button secondary" onClick={load}>Refresh</button>}>
      <table>
        <thead>
          <tr><th>Name</th><th>Code</th><th>Type</th><th>Status</th><th>Placements</th><th>Sync</th><th /></tr>
        </thead>
        <tbody>
          {sources.map((source) => (
            <tr key={source.id}>
              <td>{source.name}</td>
              <td>{source.code}</td>
              <td>{source.type}</td>
              <td>{source.status}</td>
              <td>{source._count?.placements ?? 0}</td>
              <td>{source.lastSyncAt ? new Date(source.lastSyncAt).toLocaleString() : "Never"}</td>
              <td className="row-actions">
                <button className="button secondary" onClick={async () => { if (!token) return; await api.syncSupplySource(token, source.id); await load(); }}>Sync</button>
                <button className="button ghost" onClick={async () => { if (!token) return; await api.toggleSupplySource(token, source.id); await load(); }}>Toggle</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
