import { apiRequest } from "./client";
import type { DemandRoute, HealthEvent, Organization, Placement, Property, PubmaticMapping, RequestLog, SspConnection, SupplySource, ThrottleRule, User } from "./types";

export const api = {
  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  me: (token: string) => apiRequest<User>("/auth/me", { token }),
  health: (token: string) => apiRequest<{ status: string; counters: Record<string, number>; metrics: Record<string, number>; lastEvents: HealthEvent[] }>("/health", { token }),
  organizations: (token: string) => apiRequest<{ data: Organization[] }>("/organizations", { token }),
  properties: (token: string) => apiRequest<{ data: Property[] }>("/properties", { token }),
  createProperty: (token: string, payload: Partial<Property> & { organizationId: string }) => apiRequest<{ data: Property }>("/properties", { token, method: "POST", body: JSON.stringify(payload) }),
  supplySources: (token: string) => apiRequest<{ data: SupplySource[] }>("/supply-sources", { token }),
  createSupplySource: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: SupplySource }>("/supply-sources", { token, method: "POST", body: JSON.stringify(payload) }),
  toggleSupplySource: (token: string, id: string) => apiRequest<{ data: SupplySource }>(`/supply-sources/${id}/toggle`, { token, method: "POST" }),
  syncSupplySource: (token: string, sourceId: string) => apiRequest<{ syncedCount: number }>(`/mediaocean/sources/${sourceId}/sync`, { token, method: "POST" }),
  placements: (token: string) => apiRequest<{ data: Placement[] }>("/placements", { token }),
  createPlacement: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: Placement }>("/placements", { token, method: "POST", body: JSON.stringify(payload) }),
  sspConnections: (token: string) => apiRequest<{ data: SspConnection[] }>("/ssp-connections", { token }),
  createSspConnection: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: SspConnection }>("/ssp-connections", { token, method: "POST", body: JSON.stringify(payload) }),
  mappings: (token: string) => apiRequest<{ data: PubmaticMapping[] }>("/pubmatic/mappings", { token }),
  saveMapping: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: PubmaticMapping }>("/pubmatic/mappings", { token, method: "POST", body: JSON.stringify(payload) }),
  exportMapping: (token: string, id: string) => apiRequest<{ data: PubmaticMapping }>(`/pubmatic/export/${id}`, { token, method: "POST" }),
  routes: (token: string) => apiRequest<{ data: DemandRoute[] }>("/routing/routes", { token }),
  createRoute: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: DemandRoute }>("/routing/routes", { token, method: "POST", body: JSON.stringify(payload) }),
  toggleRoute: (token: string, id: string) => apiRequest<{ data: DemandRoute }>(`/routing/routes/${id}/toggle`, { token, method: "POST" }),
  throttleRules: (token: string) => apiRequest<{ data: ThrottleRule[] }>("/throttle-rules", { token }),
  createThrottleRule: (token: string, payload: Record<string, unknown>) => apiRequest<{ data: ThrottleRule }>("/throttle-rules", { token, method: "POST", body: JSON.stringify(payload) }),
  requestLogs: (token: string) => apiRequest<{ data: RequestLog[] }>("/request-logs", { token }),
  healthEvents: (token: string) => apiRequest<{ data: HealthEvent[] }>("/health-events", { token })
};
