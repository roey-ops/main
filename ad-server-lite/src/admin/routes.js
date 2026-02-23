import { requireAdminAuth } from './auth.js';
import { buildRuntime, swapRuntime } from '../runtime.js';
import { inspectDemandTag } from '../demand/fetcher.js';
import { assertSafeUrl } from '../security/ssrf.js';

export async function adminRoutes(fastify, options) {
  const { store, runtimeState } = options;

  fastify.addHook('onRequest', requireAdminAuth);

  fastify.get('/admin/placements', async () => ({ items: store.listPlacements() }));

  fastify.post('/admin/placements', async (request, reply) => {
    const body = normalizePlacementPayload(request.body || {}, true);
    if (!body.ok) return reply.code(400).send({ error: body.error });
    try {
      const created = store.createPlacement(body.value);
      return reply.code(201).send(created);
    } catch (error) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.put('/admin/placements/:placementId', async (request, reply) => {
    const placementId = String(request.params.placementId);
    const body = normalizePlacementPayload(request.body || {}, false);
    if (!body.ok) return reply.code(400).send({ error: body.error });

    const updated = store.updatePlacement(placementId, body.value);
    if (!updated) return reply.code(404).send({ error: 'placement not found' });
    return reply.send(updated);
  });

  fastify.delete('/admin/placements/:placementId', async (request, reply) => {
    const placementId = String(request.params.placementId);
    const ok = store.deletePlacement(placementId);
    if (!ok) return reply.code(404).send({ error: 'placement not found' });
    return reply.send({ ok: true });
  });

  fastify.get('/admin/demand-endpoints', async () => ({ items: store.listDemandEndpoints() }));

  fastify.post('/admin/demand-endpoints', async (request, reply) => {
    const body = normalizeDemandPayload(request.body || {}, true);
    if (!body.ok) return reply.code(400).send({ error: body.error });
    try {
      const created = store.createDemand(body.value);
      return reply.code(201).send(created);
    } catch (error) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.put('/admin/demand-endpoints/:demandId', async (request, reply) => {
    const demandId = String(request.params.demandId);
    const body = normalizeDemandPayload(request.body || {}, false);
    if (!body.ok) return reply.code(400).send({ error: body.error });

    const updated = store.updateDemand(demandId, body.value);
    if (!updated) return reply.code(404).send({ error: 'demand endpoint not found' });
    return reply.send(updated);
  });

  fastify.delete('/admin/demand-endpoints/:demandId', async (request, reply) => {
    const demandId = String(request.params.demandId);
    const ok = store.deleteDemand(demandId);
    if (!ok) return reply.code(404).send({ error: 'demand endpoint not found' });
    return reply.send({ ok: true });
  });

  fastify.get('/admin/routing', async () => ({ routing: store.getRouting() }));

  fastify.put('/admin/routing/:placementId', async (request, reply) => {
    const placementId = String(request.params.placementId);
    const placement = store.getPlacement(placementId);
    if (!placement) return reply.code(404).send({ error: 'placement not found' });

    const demandIds = Array.isArray(request.body?.demand_ids) ? request.body.demand_ids : null;
    if (!demandIds) return reply.code(400).send({ error: 'demand_ids array required' });

    for (const demandId of demandIds) {
      if (!store.getDemand(String(demandId))) {
        return reply.code(400).send({ error: `unknown demand_id ${demandId}` });
      }
    }

    const saved = store.saveRouting(placementId, demandIds.map(String));
    return reply.send({ placement_id: placementId, demand_ids: saved });
  });

  fastify.get('/admin/global-controls', async () => ({ global_controls: store.getGlobalControls() }));

  fastify.put('/admin/global-controls', async (request, reply) => {
    const normalized = normalizeGlobalControls(request.body || {});
    if (!normalized.ok) return reply.code(400).send({ error: normalized.error });

    const saved = store.saveGlobalControls(normalized.value);
    return reply.send(saved);
  });

  fastify.post('/admin/apply', async (_request, reply) => {
    const previous = runtimeState.runtime;
    try {
      const config = store.exportConfig();
      const runtime = buildRuntime(config);
      swapRuntime(runtimeState, runtime);
      return reply.send({ ok: true, version: runtimeState.version });
    } catch (error) {
      runtimeState.runtime = previous;
      return reply.code(400).send({ error: error.message, version: runtimeState.version });
    }
  });

  fastify.get('/admin/export-config', async () => store.exportConfig());

  fastify.post('/admin/test-demand', async (request, reply) => {
    const body = request.body || {};
    const sample = body.sample_params || {};

    let demandConfig;
    if (body.demand_id) {
      const demand = store.getDemand(String(body.demand_id));
      if (!demand) return reply.code(404).send({ error: 'demand endpoint not found' });
      demandConfig = {
        id: demand.demand_id,
        vast_url_template: demand.vast_url_template,
        allowed_hosts: demand.allowed_hosts,
        timeout_ms: demand.timeout_ms,
      };
    } else if (body.raw_vast_url_template) {
      if (!Array.isArray(body.allowed_hosts) || body.allowed_hosts.length === 0) {
        return reply.code(400).send({ error: 'allowed_hosts required for raw template test' });
      }
      demandConfig = {
        id: 'raw',
        vast_url_template: String(body.raw_vast_url_template),
        allowed_hosts: body.allowed_hosts.map(String),
        timeout_ms: Number(body.timeout_ms || 500),
      };
    } else {
      return reply.code(400).send({ error: 'demand_id or raw_vast_url_template is required' });
    }

    const url = interpolateUrl(demandConfig.vast_url_template, {
      placement_id: sample.placement_id || 'test-placement',
      cb: sample.cb || String(Date.now()),
      ip: sample.ip || '198.51.100.10',
      ua: sample.ua || 'AdminTest',
      url: sample.url || 'https://publisher.example/test',
    });

    const safe = await assertSafeUrl(url, demandConfig.allowed_hosts);
    if (!safe.ok) {
      return reply.code(400).send({ ok: false, error: `ssrf_${safe.reason}` });
    }

    const result = await inspectDemandTag({
      initialUrl: url,
      allowedHosts: demandConfig.allowed_hosts,
      wrapperDepthMax: Number(store.getGlobalControls()?.wrapper_depth_max || 3),
      timeoutMs: Math.max(100, Number(demandConfig.timeout_ms)),
    });

    if (!result.ok) {
      return reply.send({ ok: false, error: result.reason, summary: null });
    }

    return reply.send({ ok: true, status_code: 200, summary: result.summary });
  });
}

function normalizePlacementPayload(body, creating) {
  const placementId = String(body.placement_id || '').trim();
  if (creating && !placementId) {
    return { ok: false, error: 'placement_id is required' };
  }

  const freq = Number(body.freq_cap_per_day);
  if (Number.isNaN(freq) || freq < 1 || freq > 1000) {
    return { ok: false, error: 'freq_cap_per_day must be between 1 and 1000' };
  }

  const allowedDomains = splitList(body.allowed_domains);
  if (!allowedDomains.length) {
    return { ok: false, error: 'allowed_domains must contain at least one domain' };
  }

  return {
    ok: true,
    value: {
      placement_id: placementId,
      name: String(body.name || placementId),
      allowed_domains: allowedDomains,
      mode: 'waterfall',
      freq_cap_per_day: freq,
      per_ip_ratelimit: parseLimiter(body.per_ip_ratelimit),
      per_placement_ratelimit: parseLimiter(body.per_placement_ratelimit),
    },
  };
}

function normalizeDemandPayload(body, creating) {
  const demandId = String(body.demand_id || '').trim();
  if (creating && !demandId) {
    return { ok: false, error: 'demand_id is required' };
  }

  const template = String(body.vast_url_template || '').trim();
  if (!template.includes('{placement_id}')) {
    return { ok: false, error: 'vast_url_template must include {placement_id}' };
  }

  let parsed;
  try {
    parsed = new URL(template.replace('{placement_id}', 'x').replace('{cb}', '1'));
  } catch {
    return { ok: false, error: 'vast_url_template must be a valid URL template' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { ok: false, error: 'vast_url_template scheme must be http/https' };
  }

  const timeoutMs = Number(body.timeout_ms);
  if (Number.isNaN(timeoutMs) || timeoutMs < 50 || timeoutMs > 5000) {
    return { ok: false, error: 'timeout_ms must be between 50 and 5000' };
  }

  const qps = parseLimiter(body.qps_limit);
  if (!qps) {
    return { ok: false, error: 'qps_limit invalid' };
  }

  const dailyCap = Number(body.daily_cap);
  if (Number.isNaN(dailyCap) || dailyCap < 1) {
    return { ok: false, error: 'daily_cap must be positive' };
  }

  const allowedHosts = splitList(body.allowed_hosts);
  if (!allowedHosts.length) {
    return { ok: false, error: 'allowed_hosts required' };
  }

  return {
    ok: true,
    value: {
      demand_id: demandId,
      name: String(body.name || demandId),
      vast_url_template: template,
      timeout_ms: timeoutMs,
      priority: Number(body.priority || 1),
      qps_limit: qps,
      daily_cap: dailyCap,
      max_concurrent: Number(body.max_concurrent || 10),
      allowed_hosts: allowedHosts,
    },
  };
}

function normalizeGlobalControls(body) {
  const deadline = Number(body.overall_deadline_ms);
  const wrapperDepth = Number(body.wrapper_depth_max);
  const maxConc = Number(body.max_concurrent_fetches);
  if ([deadline, wrapperDepth, maxConc].some(Number.isNaN)) {
    return { ok: false, error: 'numeric global controls are required' };
  }
  if (wrapperDepth < 0 || wrapperDepth > 10) {
    return { ok: false, error: 'wrapper_depth_max must be between 0 and 10' };
  }

  const perIp = parseLimiter(body.per_ip_ratelimit);
  const perPlacement = parseLimiter(body.per_placement_ratelimit);
  if (!perIp || !perPlacement) {
    return { ok: false, error: 'rate limit configs invalid' };
  }

  return {
    ok: true,
    value: {
      overall_deadline_ms: deadline,
      wrapper_depth_max: wrapperDepth,
      max_concurrent_fetches: maxConc,
      cb_failure_threshold: Number(body.cb_failure_threshold || 5),
      cb_cooldown_ms: Number(body.cb_cooldown_ms || 20000),
      cb_half_open_probes: Number(body.cb_half_open_probes || 1),
      per_ip_ratelimit: perIp,
      per_placement_ratelimit: perPlacement,
    },
  };
}

function splitList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function parseLimiter(value) {
  if (!value) return null;
  const refill = Number(value.refill_per_sec);
  const burst = Number(value.burst);
  if (Number.isNaN(refill) || Number.isNaN(burst) || refill <= 0 || burst <= 0) {
    return null;
  }
  return { refill_per_sec: refill, burst };
}

function interpolateUrl(template, values) {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
    const raw = values[key] ?? '';
    return encodeURIComponent(String(raw));
  });
}
