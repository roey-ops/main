import { useEffect, useState } from "react";
import { api } from "../api/service";
import { Placement } from "../api/types";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function PlacementsPage() {
  const { token } = useAuth();
  const [placements, setPlacements] = useState<Placement[]>([]);

  useEffect(() => {
    if (!token) return;
    api.placements(token).then((response) => setPlacements(response.data));
  }, [token]);

  return (
    <TableCard title="Placements / Inventory">
      <table>
        <thead>
          <tr><th>Name</th><th>Code</th><th>Property</th><th>Source</th><th>Type</th><th>Format</th><th>Status</th></tr>
        </thead>
        <tbody>
          {placements.map((placement) => (
            <tr key={placement.id}>
              <td>{placement.name}</td>
              <td>{placement.code}</td>
              <td>{placement.property?.code}</td>
              <td>{placement.supplySource?.code}</td>
              <td>{placement.type}</td>
              <td>{placement.format}</td>
              <td>{placement.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
