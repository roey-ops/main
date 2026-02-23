CREATE TABLE IF NOT EXISTS placements (
  placement_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  allowed_domains_json TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'waterfall',
  freq_cap_per_day INTEGER NOT NULL DEFAULT 3,
  per_ip_ratelimit_json TEXT,
  per_placement_ratelimit_json TEXT
);

CREATE TABLE IF NOT EXISTS demand_endpoints (
  demand_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  vast_url_template TEXT NOT NULL,
  timeout_ms INTEGER NOT NULL,
  priority INTEGER NOT NULL,
  qps_limit_json TEXT NOT NULL,
  daily_cap INTEGER NOT NULL,
  max_concurrent INTEGER NOT NULL DEFAULT 10,
  allowed_hosts_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routing (
  placement_id TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (placement_id, demand_id)
);

CREATE TABLE IF NOT EXISTS global_controls (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  overall_deadline_ms INTEGER NOT NULL,
  wrapper_depth_max INTEGER NOT NULL,
  max_concurrent_fetches INTEGER NOT NULL,
  cb_failure_threshold INTEGER NOT NULL,
  cb_cooldown_ms INTEGER NOT NULL,
  cb_half_open_probes INTEGER NOT NULL,
  per_ip_ratelimit_json TEXT NOT NULL,
  per_placement_ratelimit_json TEXT NOT NULL
);
