export type Limiter = {
  refill_per_sec: number;
  burst: number;
};

export type Placement = {
  placement_id: string;
  name: string;
  allowed_domains: string[];
  mode: 'waterfall';
  freq_cap_per_day: number;
  per_ip_ratelimit: Limiter | null;
  per_placement_ratelimit: Limiter | null;
};

export type DemandEndpoint = {
  demand_id: string;
  name: string;
  vast_url_template: string;
  timeout_ms: number;
  priority: number;
  qps_limit: Limiter;
  daily_cap: number;
  max_concurrent: number;
  allowed_hosts: string[];
};

export type GlobalControls = {
  overall_deadline_ms: number;
  wrapper_depth_max: number;
  max_concurrent_fetches: number;
  cb_failure_threshold: number;
  cb_cooldown_ms: number;
  cb_half_open_probes: number;
  per_ip_ratelimit: Limiter;
  per_placement_ratelimit: Limiter;
};
