export type Status = "ACTIVE" | "INACTIVE" | "DISABLED" | "ERROR" | "PENDING" | "ARCHIVED";

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  organizationId: string | null;
};

export type Organization = {
  id: string;
  name: string;
  slug: string;
  status: Status;
  _count?: Record<string, number>;
};

export type Property = {
  id: string;
  name: string;
  code: string;
  domain?: string | null;
  appBundle?: string | null;
  platform: string;
  status: Status;
};

export type SupplySource = {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  type: string;
  adapterKey: string;
  status: Status;
  syncStatus: Status;
  lastSyncAt?: string | null;
  _count?: { placements: number };
};

export type Placement = {
  id: string;
  organizationId: string;
  propertyId: string;
  supplySourceId: string;
  name: string;
  code: string;
  type: string;
  format: string;
  status: Status;
  property?: Property;
  supplySource?: SupplySource;
  pubmaticMappings?: PubmaticMapping[];
  demandRoutes?: DemandRoute[];
};

export type SspConnection = {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  type: string;
  status: Status;
  endpointBaseUrl?: string | null;
};

export type PubmaticMapping = {
  id: string;
  placementId: string;
  sspConnectionId: string;
  status: Status;
  pubmaticSiteId?: string | null;
  pubmaticPublisherId?: string | null;
  pubmaticAdUnitId?: string | null;
  pubmaticAdUnitName?: string | null;
  lastExportedAt?: string | null;
  lastExportStatus: Status;
  placement?: Placement;
  sspConnection?: SspConnection;
};

export type DemandRoute = {
  id: string;
  placementId: string;
  sspConnectionId: string;
  name: string;
  priority: number;
  status: Status;
  trafficPercent: number;
  allowlistedDomains: string[];
  blocklistedDomains: string[];
  placement?: Placement;
  sspConnection?: SspConnection;
};

export type ThrottleRule = {
  id: string;
  name: string;
  scope: string;
  status: Status;
  requestsPerMin: number;
  burstLimit: number;
  allowlist: string[];
  blocklist: string[];
};

export type RequestLog = {
  id: string;
  traceId: string;
  direction: string;
  requestPath: string;
  method: string;
  statusCode?: number | null;
  latencyMs?: number | null;
  domain?: string | null;
  createdAt: string;
  errorMessage?: string | null;
  placement?: Placement | null;
  supplySource?: SupplySource | null;
};

export type HealthEvent = {
  id: string;
  service: string;
  state: string;
  severity: string;
  message: string;
  createdAt: string;
};
