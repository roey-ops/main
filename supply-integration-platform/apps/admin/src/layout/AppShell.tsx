import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const items = [
  ["/", "Dashboard"],
  ["/sources", "Supply Sources"],
  ["/placements", "Placements"],
  ["/new-supply", "Create Supply"],
  ["/pubmatic", "PubMatic"],
  ["/sync", "Sync Status"],
  ["/logs", "Request Logs"],
  ["/routes", "Routes"],
  ["/throttles", "Throttles"]
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar card">
        <div>
          <div className="eyebrow">Supply Integration</div>
          <h1>Control Plane</h1>
          <p className="muted">Mediaocean to PubMatic MVP</p>
        </div>
        <nav className="nav-list">
          {items.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "nav-item active" : "nav-item")} end={to === "/"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="muted small">{user?.email}</div>
          <button className="button secondary" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
