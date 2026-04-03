import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/service";
import { Organization, Property, SupplySource } from "../api/types";
import { FormCard } from "../components/FormCard";
import { useAuth } from "../context/AuthContext";

export function NewSupplyPage() {
  const { token } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [sources, setSources] = useState<SupplySource[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const [sourceForm, setSourceForm] = useState({ name: "", code: "", adapterKey: "mock-mediaocean", type: "MEDIAOCEAN" });
  const [propertyForm, setPropertyForm] = useState({ name: "", code: "", domain: "publisher.example", platform: "VIDEO" });
  const [placementForm, setPlacementForm] = useState({ name: "", code: "", format: "instream", type: "VIDEO" });

  useEffect(() => {
    if (!token) return;
    Promise.all([api.organizations(token), api.properties(token), api.supplySources(token)]).then(([orgRes, propRes, srcRes]) => {
      setOrganizations(orgRes.data);
      setProperties(propRes.data);
      setSources(srcRes.data);
    });
  }, [token]);

  const organizationId = organizations[0]?.id ?? "";
  const propertyId = properties[0]?.id ?? "";
  const sourceId = sources[0]?.id ?? "";

  async function createSource(event: FormEvent) {
    event.preventDefault();
    if (!token || !organizationId) return;
    await api.createSupplySource(token, { ...sourceForm, organizationId, status: "ACTIVE" });
    setMessage("Supply source created");
    const srcRes = await api.supplySources(token);
    setSources(srcRes.data);
  }

  async function createProperty(event: FormEvent) {
    event.preventDefault();
    if (!token || !organizationId) return;
    await api.createProperty(token, { ...propertyForm, organizationId, status: "ACTIVE" });
    setMessage("Property created");
    const propRes = await api.properties(token);
    setProperties(propRes.data);
  }

  async function createPlacement(event: FormEvent) {
    event.preventDefault();
    if (!token || !organizationId || !propertyId || !sourceId) return;
    await api.createPlacement(token, {
      ...placementForm,
      organizationId,
      propertyId,
      supplySourceId: sourceId,
      status: "ACTIVE",
      currency: "USD"
    });
    setMessage("Placement created");
  }

  return (
    <div className="page-grid two-column">
      <FormCard title="Create Supply Source" description="Register a Mediaocean or manual upstream source.">
        <form className="form-grid" onSubmit={createSource}>
          <input placeholder="Source name" value={sourceForm.name} onChange={(e) => setSourceForm({ ...sourceForm, name: e.target.value })} />
          <input placeholder="Source code" value={sourceForm.code} onChange={(e) => setSourceForm({ ...sourceForm, code: e.target.value })} />
          <input placeholder="Adapter key" value={sourceForm.adapterKey} onChange={(e) => setSourceForm({ ...sourceForm, adapterKey: e.target.value })} />
          <select value={sourceForm.type} onChange={(e) => setSourceForm({ ...sourceForm, type: e.target.value })}>
            <option value="MEDIAOCEAN">Mediaocean</option>
            <option value="MANUAL">Manual</option>
            <option value="CUSTOM">Custom</option>
          </select>
          <button className="button">Create source</button>
        </form>
      </FormCard>
      <FormCard title="Create Property" description="Define the publisher domain or app that owns placements.">
        <form className="form-grid" onSubmit={createProperty}>
          <input placeholder="Property name" value={propertyForm.name} onChange={(e) => setPropertyForm({ ...propertyForm, name: e.target.value })} />
          <input placeholder="Property code" value={propertyForm.code} onChange={(e) => setPropertyForm({ ...propertyForm, code: e.target.value })} />
          <input placeholder="Domain" value={propertyForm.domain} onChange={(e) => setPropertyForm({ ...propertyForm, domain: e.target.value })} />
          <select value={propertyForm.platform} onChange={(e) => setPropertyForm({ ...propertyForm, platform: e.target.value })}>
            <option value="VIDEO">Video</option>
            <option value="WEB">Web</option>
            <option value="APP">App</option>
            <option value="CTV">CTV</option>
            <option value="DISPLAY">Display</option>
          </select>
          <button className="button">Create property</button>
        </form>
      </FormCard>
      <FormCard title="Create Placement" description="Define inventory to route into PubMatic.">
        <form className="form-grid" onSubmit={createPlacement}>
          <input placeholder="Placement name" value={placementForm.name} onChange={(e) => setPlacementForm({ ...placementForm, name: e.target.value })} />
          <input placeholder="Placement code" value={placementForm.code} onChange={(e) => setPlacementForm({ ...placementForm, code: e.target.value })} />
          <input placeholder="Format" value={placementForm.format} onChange={(e) => setPlacementForm({ ...placementForm, format: e.target.value })} />
          <select value={placementForm.type} onChange={(e) => setPlacementForm({ ...placementForm, type: e.target.value })}>
            <option value="VIDEO">Video</option>
            <option value="DISPLAY">Display</option>
            <option value="APP">App</option>
          </select>
          <button className="button" disabled={!propertyId || !sourceId}>Create placement</button>
        </form>
      </FormCard>
      {message ? <div className="card notice-banner">{message}</div> : null}
    </div>
  );
}
