import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/service";
import { Placement, PubmaticMapping, SspConnection } from "../api/types";
import { FormCard } from "../components/FormCard";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function PubmaticPage() {
  const { token } = useAuth();
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [connections, setConnections] = useState<SspConnection[]>([]);
  const [mappings, setMappings] = useState<PubmaticMapping[]>([]);
  const [connectionForm, setConnectionForm] = useState({ name: "PubMatic Primary", code: "pubmatic-secondary", endpointBaseUrl: "https://api.pubmatic.example" });
  const [mappingForm, setMappingForm] = useState({ pubmaticSiteId: "", pubmaticPublisherId: "", pubmaticAdUnitName: "" });

  async function load() {
    if (!token) return;
    const [placementRes, connectionRes, mappingRes] = await Promise.all([
      api.placements(token),
      api.sspConnections(token),
      api.mappings(token)
    ]);
    setPlacements(placementRes.data);
    setConnections(connectionRes.data);
    setMappings(mappingRes.data);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function createConnection(event: FormEvent) {
    event.preventDefault();
    if (!token || placements.length === 0) return;
    await api.createSspConnection(token, {
      organizationId: placements[0].organizationId,
      ...connectionForm,
      type: "PUBMATIC",
      status: "ACTIVE",
      authConfig: { apiKey: "mock-pubmatic-key" },
      settings: { timeoutMs: 1200 }
    });
    await load();
  }

  async function createMapping(event: FormEvent) {
    event.preventDefault();
    if (!token || placements.length === 0 || connections.length === 0) return;
    await api.saveMapping(token, {
      placementId: placements[0].id,
      sspConnectionId: connections[0].id,
      status: "ACTIVE",
      ...mappingForm
    });
    await load();
  }

  return (
    <div className="page-grid two-column">
      <FormCard title="Connect PubMatic" description="Store connector credentials and endpoint metadata.">
        <form className="form-grid" onSubmit={createConnection}>
          <input placeholder="Connection name" value={connectionForm.name} onChange={(e) => setConnectionForm({ ...connectionForm, name: e.target.value })} />
          <input placeholder="Connection code" value={connectionForm.code} onChange={(e) => setConnectionForm({ ...connectionForm, code: e.target.value })} />
          <input placeholder="Endpoint" value={connectionForm.endpointBaseUrl} onChange={(e) => setConnectionForm({ ...connectionForm, endpointBaseUrl: e.target.value })} />
          <button className="button">Save connection</button>
        </form>
      </FormCard>
      <FormCard title="Create PubMatic Mapping" description="Map an internal placement to PubMatic inventory identifiers.">
        <form className="form-grid" onSubmit={createMapping}>
          <input placeholder="PubMatic site ID" value={mappingForm.pubmaticSiteId} onChange={(e) => setMappingForm({ ...mappingForm, pubmaticSiteId: e.target.value })} />
          <input placeholder="Publisher ID" value={mappingForm.pubmaticPublisherId} onChange={(e) => setMappingForm({ ...mappingForm, pubmaticPublisherId: e.target.value })} />
          <input placeholder="Ad unit name" value={mappingForm.pubmaticAdUnitName} onChange={(e) => setMappingForm({ ...mappingForm, pubmaticAdUnitName: e.target.value })} />
          <button className="button" disabled={placements.length === 0 || connections.length === 0}>Save mapping</button>
        </form>
      </FormCard>
      <TableCard title="Mappings">
        <table>
          <thead>
            <tr><th>Placement</th><th>Connection</th><th>Site</th><th>Publisher</th><th>Export</th><th /></tr>
          </thead>
          <tbody>
            {mappings.map((mapping) => (
              <tr key={mapping.id}>
                <td>{mapping.placement?.code}</td>
                <td>{mapping.sspConnection?.code}</td>
                <td>{mapping.pubmaticSiteId}</td>
                <td>{mapping.pubmaticPublisherId}</td>
                <td>{mapping.lastExportStatus}</td>
                <td><button className="button secondary" onClick={async () => { if (!token) return; await api.exportMapping(token, mapping.id); await load(); }}>Export</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
