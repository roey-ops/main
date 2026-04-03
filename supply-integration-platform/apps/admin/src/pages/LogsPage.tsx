import { useEffect, useState } from "react";
import { api } from "../api/service";
import { RequestLog } from "../api/types";
import { TableCard } from "../components/TableCard";
import { useAuth } from "../context/AuthContext";

export function LogsPage() {
  const { token } = useAuth();
  const [logs, setLogs] = useState<RequestLog[]>([]);

  useEffect(() => {
    if (!token) return;
    api.requestLogs(token).then((response) => setLogs(response.data));
  }, [token]);

  return (
    <TableCard title="Request Logs">
      <table>
        <thead><tr><th>Trace</th><th>Path</th><th>Method</th><th>Status</th><th>Latency</th><th>Domain</th><th>Time</th></tr></thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id}>
              <td>{log.traceId}</td>
              <td>{log.requestPath}</td>
              <td>{log.method}</td>
              <td>{log.statusCode ?? "-"}</td>
              <td>{log.latencyMs ?? "-"}</td>
              <td>{log.domain ?? "-"}</td>
              <td>{new Date(log.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
