import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { loadConfig } from '../config.js';

export class AdminStore {
  constructor({ dbPath, seedConfigPath, migrationPath }) {
    this.dbPath = dbPath;
    this.seedConfigPath = seedConfigPath;
    this.migrationPath = migrationPath;

    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
  }

  init() {
    const sql = fs.readFileSync(this.migrationPath, 'utf8');
    this.db.exec(sql);

    const placementCount = this.db.prepare('SELECT COUNT(*) AS count FROM placements').get().count;
    if (placementCount === 0) {
      this.seedFromConfig();
    }
  }

  close() {
    this.db.close();
  }

  seedFromConfig() {
    const cfg = loadConfig(this.seedConfigPath);
    const tx = this.db.transaction(() => {
      for (const p of cfg.placements) {
        this.createPlacement({
          placement_id: p.placement_id,
          name: p.name || p.placement_id,
          allowed_domains: p.allowed_domains || [],
          mode: p.mode || 'waterfall',
          freq_cap_per_day: Number(p.frequency_cap?.max_impressions || 3),
          per_ip_ratelimit: p.per_ip_ratelimit || null,
          per_placement_ratelimit: p.per_placement_ratelimit || null,
        });
      }

      for (const d of cfg.demand_endpoints) {
        this.createDemand({
          demand_id: d.id,
          name: d.name || d.id,
          vast_url_template: d.vast_url_template,
          timeout_ms: Number(d.timeout_ms),
          priority: Number(d.priority || 1),
          qps_limit: d.qps_limit,
          daily_cap: Number(d.daily_cap),
          max_concurrent: Number(d.max_concurrent || 10),
          allowed_hosts: d.allowed_hosts || [],
        });
      }

      for (const [placementId, chain] of Object.entries(cfg.routing || {})) {
        this.saveRouting(placementId, chain);
      }

      this.saveGlobalControls({
        ...cfg.global_controls,
        cb_failure_threshold: Number(process.env.CB_FAILURE_THRESHOLD || 5),
        cb_cooldown_ms: Number(process.env.CB_COOLDOWN_MS || 20000),
        cb_half_open_probes: Number(process.env.CB_HALF_OPEN_PROBES || 1),
      });
    });

    tx();
  }

  listPlacements() {
    const rows = this.db.prepare('SELECT * FROM placements ORDER BY placement_id').all();
    return rows.map(parsePlacementRow);
  }

  getPlacement(placementId) {
    const row = this.db.prepare('SELECT * FROM placements WHERE placement_id = ?').get(placementId);
    return row ? parsePlacementRow(row) : null;
  }

  createPlacement(payload) {
    this.db
      .prepare(
        `INSERT INTO placements
        (placement_id, name, allowed_domains_json, mode, freq_cap_per_day, per_ip_ratelimit_json, per_placement_ratelimit_json)
        VALUES (@placement_id, @name, @allowed_domains_json, @mode, @freq_cap_per_day, @per_ip_ratelimit_json, @per_placement_ratelimit_json)`,
      )
      .run({
        ...payload,
        allowed_domains_json: JSON.stringify(payload.allowed_domains || []),
        per_ip_ratelimit_json: payload.per_ip_ratelimit ? JSON.stringify(payload.per_ip_ratelimit) : null,
        per_placement_ratelimit_json: payload.per_placement_ratelimit
          ? JSON.stringify(payload.per_placement_ratelimit)
          : null,
      });
    return this.getPlacement(payload.placement_id);
  }

  updatePlacement(placementId, payload) {
    const existing = this.getPlacement(placementId);
    if (!existing) return null;
    const merged = { ...existing, ...payload, placement_id: placementId };

    this.db
      .prepare(
        `UPDATE placements SET
          name=@name,
          allowed_domains_json=@allowed_domains_json,
          mode=@mode,
          freq_cap_per_day=@freq_cap_per_day,
          per_ip_ratelimit_json=@per_ip_ratelimit_json,
          per_placement_ratelimit_json=@per_placement_ratelimit_json
          WHERE placement_id=@placement_id`,
      )
      .run({
        ...merged,
        allowed_domains_json: JSON.stringify(merged.allowed_domains || []),
        per_ip_ratelimit_json: merged.per_ip_ratelimit ? JSON.stringify(merged.per_ip_ratelimit) : null,
        per_placement_ratelimit_json: merged.per_placement_ratelimit
          ? JSON.stringify(merged.per_placement_ratelimit)
          : null,
      });

    return this.getPlacement(placementId);
  }

  deletePlacement(placementId) {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM routing WHERE placement_id = ?').run(placementId);
      return this.db.prepare('DELETE FROM placements WHERE placement_id = ?').run(placementId).changes > 0;
    });
    return tx();
  }

  listDemandEndpoints() {
    const rows = this.db.prepare('SELECT * FROM demand_endpoints ORDER BY priority ASC, demand_id ASC').all();
    return rows.map(parseDemandRow);
  }

  getDemand(demandId) {
    const row = this.db.prepare('SELECT * FROM demand_endpoints WHERE demand_id = ?').get(demandId);
    return row ? parseDemandRow(row) : null;
  }

  createDemand(payload) {
    this.db
      .prepare(
        `INSERT INTO demand_endpoints
        (demand_id, name, vast_url_template, timeout_ms, priority, qps_limit_json, daily_cap, max_concurrent, allowed_hosts_json)
        VALUES (@demand_id, @name, @vast_url_template, @timeout_ms, @priority, @qps_limit_json, @daily_cap, @max_concurrent, @allowed_hosts_json)`,
      )
      .run({
        ...payload,
        qps_limit_json: JSON.stringify(payload.qps_limit),
        allowed_hosts_json: JSON.stringify(payload.allowed_hosts || []),
      });
    return this.getDemand(payload.demand_id);
  }

  updateDemand(demandId, payload) {
    const existing = this.getDemand(demandId);
    if (!existing) return null;
    const merged = { ...existing, ...payload, demand_id: demandId };

    this.db
      .prepare(
        `UPDATE demand_endpoints SET
          name=@name,
          vast_url_template=@vast_url_template,
          timeout_ms=@timeout_ms,
          priority=@priority,
          qps_limit_json=@qps_limit_json,
          daily_cap=@daily_cap,
          max_concurrent=@max_concurrent,
          allowed_hosts_json=@allowed_hosts_json
          WHERE demand_id=@demand_id`,
      )
      .run({
        ...merged,
        qps_limit_json: JSON.stringify(merged.qps_limit),
        allowed_hosts_json: JSON.stringify(merged.allowed_hosts || []),
      });

    return this.getDemand(demandId);
  }

  deleteDemand(demandId) {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM routing WHERE demand_id = ?').run(demandId);
      return this.db.prepare('DELETE FROM demand_endpoints WHERE demand_id = ?').run(demandId).changes > 0;
    });
    return tx();
  }

  getRouting() {
    const rows = this.db
      .prepare('SELECT placement_id, demand_id, position FROM routing ORDER BY placement_id ASC, position ASC')
      .all();
    const routing = {};
    for (const row of rows) {
      if (!routing[row.placement_id]) routing[row.placement_id] = [];
      routing[row.placement_id].push(row.demand_id);
    }
    return routing;
  }

  saveRouting(placementId, demandIds) {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM routing WHERE placement_id = ?').run(placementId);
      const insert = this.db.prepare(
        'INSERT INTO routing (placement_id, demand_id, position) VALUES (?, ?, ?)',
      );
      demandIds.forEach((demandId, idx) => insert.run(placementId, demandId, idx));
    });
    tx();
    return this.getRouting()[placementId] || [];
  }

  getGlobalControls() {
    const row = this.db.prepare('SELECT * FROM global_controls WHERE id = 1').get();
    if (!row) return null;
    return parseGlobalControlsRow(row);
  }

  saveGlobalControls(payload) {
    const existing = this.getGlobalControls();
    const next = existing ? { ...existing, ...payload } : payload;

    this.db
      .prepare(
        `INSERT INTO global_controls
          (id, overall_deadline_ms, wrapper_depth_max, max_concurrent_fetches, cb_failure_threshold, cb_cooldown_ms, cb_half_open_probes, per_ip_ratelimit_json, per_placement_ratelimit_json)
        VALUES (1, @overall_deadline_ms, @wrapper_depth_max, @max_concurrent_fetches, @cb_failure_threshold, @cb_cooldown_ms, @cb_half_open_probes, @per_ip_ratelimit_json, @per_placement_ratelimit_json)
        ON CONFLICT(id) DO UPDATE SET
          overall_deadline_ms=excluded.overall_deadline_ms,
          wrapper_depth_max=excluded.wrapper_depth_max,
          max_concurrent_fetches=excluded.max_concurrent_fetches,
          cb_failure_threshold=excluded.cb_failure_threshold,
          cb_cooldown_ms=excluded.cb_cooldown_ms,
          cb_half_open_probes=excluded.cb_half_open_probes,
          per_ip_ratelimit_json=excluded.per_ip_ratelimit_json,
          per_placement_ratelimit_json=excluded.per_placement_ratelimit_json`,
      )
      .run({
        ...next,
        per_ip_ratelimit_json: JSON.stringify(next.per_ip_ratelimit),
        per_placement_ratelimit_json: JSON.stringify(next.per_placement_ratelimit),
      });

    return this.getGlobalControls();
  }

  exportConfig() {
    const placements = this.listPlacements().map((p) => ({
      placement_id: p.placement_id,
      name: p.name,
      allowed_domains: p.allowed_domains,
      mode: p.mode,
      frequency_cap: {
        max_impressions: Number(p.freq_cap_per_day),
        window_seconds: 86400,
      },
      per_ip_ratelimit: p.per_ip_ratelimit || null,
      per_placement_ratelimit: p.per_placement_ratelimit || null,
    }));

    const demand_endpoints = this.listDemandEndpoints().map((d) => ({
      id: d.demand_id,
      name: d.name,
      vast_url_template: d.vast_url_template,
      priority: Number(d.priority),
      timeout_ms: Number(d.timeout_ms),
      qps_limit: d.qps_limit,
      daily_cap: Number(d.daily_cap),
      max_concurrent: Number(d.max_concurrent),
      allowed_hosts: d.allowed_hosts,
    }));

    const global_controls = this.getGlobalControls();
    const routing = this.getRouting();

    return {
      placements,
      demand_endpoints,
      routing,
      global_controls,
    };
  }
}

function parsePlacementRow(row) {
  return {
    placement_id: row.placement_id,
    name: row.name,
    allowed_domains: JSON.parse(row.allowed_domains_json || '[]'),
    mode: row.mode,
    freq_cap_per_day: Number(row.freq_cap_per_day),
    per_ip_ratelimit: row.per_ip_ratelimit_json ? JSON.parse(row.per_ip_ratelimit_json) : null,
    per_placement_ratelimit: row.per_placement_ratelimit_json
      ? JSON.parse(row.per_placement_ratelimit_json)
      : null,
  };
}

function parseDemandRow(row) {
  return {
    demand_id: row.demand_id,
    name: row.name,
    vast_url_template: row.vast_url_template,
    timeout_ms: Number(row.timeout_ms),
    priority: Number(row.priority),
    qps_limit: JSON.parse(row.qps_limit_json || '{}'),
    daily_cap: Number(row.daily_cap),
    max_concurrent: Number(row.max_concurrent),
    allowed_hosts: JSON.parse(row.allowed_hosts_json || '[]'),
  };
}

function parseGlobalControlsRow(row) {
  return {
    overall_deadline_ms: Number(row.overall_deadline_ms),
    wrapper_depth_max: Number(row.wrapper_depth_max),
    max_concurrent_fetches: Number(row.max_concurrent_fetches),
    cb_failure_threshold: Number(row.cb_failure_threshold),
    cb_cooldown_ms: Number(row.cb_cooldown_ms),
    cb_half_open_probes: Number(row.cb_half_open_probes),
    per_ip_ratelimit: JSON.parse(row.per_ip_ratelimit_json),
    per_placement_ratelimit: JSON.parse(row.per_placement_ratelimit_json),
  };
}
