import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { AppShell } from "./layout/AppShell";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { LogsPage } from "./pages/LogsPage";
import { NewSupplyPage } from "./pages/NewSupplyPage";
import { PlacementsPage } from "./pages/PlacementsPage";
import { PubmaticPage } from "./pages/PubmaticPage";
import { RoutesPage } from "./pages/RoutesPage";
import { SupplySourcesPage } from "./pages/SupplySourcesPage";
import { SyncStatusPage } from "./pages/SyncStatusPage";
import { ThrottlesPage } from "./pages/ThrottlesPage";

export default function App() {
  const { token, loading } = useAuth();

  if (loading) {
    return <div className="loading-screen">Loading...</div>;
  }

  if (!token) {
    return <LoginPage />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/sources" element={<SupplySourcesPage />} />
        <Route path="/placements" element={<PlacementsPage />} />
        <Route path="/new-supply" element={<NewSupplyPage />} />
        <Route path="/pubmatic" element={<PubmaticPage />} />
        <Route path="/sync" element={<SyncStatusPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/throttles" element={<ThrottlesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
