import client from 'prom-client';

const register = new client.Registry();
client.collectDefaultMetrics({ register });

export const requestsTotal = new client.Counter({
  name: 'vast_router_requests_total',
  help: 'Total VAST router requests',
  labelNames: ['outcome'],
  registers: [register],
});

export const demandCallsTotal = new client.Counter({
  name: 'vast_router_demand_calls_total',
  help: 'Demand call attempts',
  labelNames: ['demand_id', 'result'],
  registers: [register],
});

export const requestLatencyMs = new client.Histogram({
  name: 'vast_router_request_latency_ms',
  help: 'Request latency in milliseconds',
  labelNames: ['outcome'],
  buckets: [25, 50, 100, 200, 400, 800, 1200, 2000],
  registers: [register],
});

export async function renderMetrics() {
  return register.metrics();
}

export function metricsContentType() {
  return register.contentType;
}
