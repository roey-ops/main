import crypto from 'node:crypto';
import { fetchDemandVast } from '../demand/fetcher.js';
import { takeToken } from '../controls/tokenBucket.js';
import { canServeByFrequency, recordImpression } from '../controls/frequencyCap.js';
import {
  canAttemptDemand,
  recordDemandFailure,
  recordDemandSuccess,
} from '../controls/demandGuards.js';
import { demandCallsTotal, requestLatencyMs, requestsTotal } from '../metrics.js';

export async function vastRoutes(fastify, options) {
  const { getRuntime, redis } = options;

  fastify.get('/vast', async (request, reply) => {
    const startedAt = Date.now();
    const errors = [];
    const query = request.query || {};
    const runtime = getRuntime();
    const config = runtime.config;

    const placementId = String(query.placement_id || '');
    if (!placementId) {
      requestsTotal.inc({ outcome: 'bad_request' });
      return reply.code(400).send({ error: 'placement_id is required' });
    }

    const placement = config.placementsById.get(placementId);
    if (!placement) {
      requestsTotal.inc({ outcome: 'bad_request' });
      return reply.code(400).send({ error: 'invalid placement_id' });
    }

    const ip = extractIp(request, query);
    const ua = String(request.headers['user-agent'] || query.ua || '');
    const pageUrl = query.url ? String(query.url) : '';

    if (pageUrl && !isAllowedDomain(pageUrl, placement.allowed_domains || [])) {
      requestsTotal.inc({ outcome: 'bad_request' });
      return reply.code(400).send({ error: 'url domain not allowed for placement' });
    }

    const ipLimiter = placement.per_ip_ratelimit || config.global_controls.per_ip_ratelimit;
    const placementLimiter =
      placement.per_placement_ratelimit || config.global_controls.per_placement_ratelimit;

    const ipRate = await takeToken(
      redis,
      `rl:ip:${ip}`,
      ipLimiter,
      Date.now(),
      1,
    );
    if (!ipRate.allowed) {
      requestsTotal.inc({ outcome: 'rate_limited' });
      requestLatencyMs.observe({ outcome: 'rate_limited' }, Date.now() - startedAt);
      return reply.code(429).send({ error: 'rate limited by ip' });
    }

    const placementRate = await takeToken(
      redis,
      `rl:placement:${placementId}`,
      placementLimiter,
      Date.now(),
      1,
    );
    if (!placementRate.allowed) {
      requestsTotal.inc({ outcome: 'rate_limited' });
      requestLatencyMs.observe({ outcome: 'rate_limited' }, Date.now() - startedAt);
      return reply.code(429).send({ error: 'rate limited by placement' });
    }

    const uid = request.cookies?.uid || makeFallbackUser(ip, ua);
    const freqCap = placement.frequency_cap || { max_impressions: 3, window_seconds: 86400 };
    const allowedByFreq = await canServeByFrequency(
      redis,
      uid,
      placementId,
      Number(freqCap.max_impressions),
      Number(freqCap.window_seconds),
    );
    if (!allowedByFreq) {
      requestsTotal.inc({ outcome: 'frequency_capped' });
      requestLatencyMs.observe({ outcome: 'frequency_capped' }, Date.now() - startedAt);
      return reply.code(204).send();
    }

    const route = config.routing?.[placementId] || [];
    const deadlineAt = startedAt + Number(config.global_controls.overall_deadline_ms);
    let chosenDemandId = null;

    for (const demandId of route) {
      const demand = config.demandById.get(demandId);
      if (!demand) {
        errors.push(`missing_demand_config_${demandId}`);
        continue;
      }

      if (Date.now() >= deadlineAt) {
        errors.push('overall_deadline_exceeded');
        break;
      }

      const gate = await canAttemptDemand(
        redis,
        {
          ...demand,
          cb_controls: {
            failure_threshold: config.global_controls.cb_failure_threshold,
            cooldown_ms: config.global_controls.cb_cooldown_ms,
            half_open_probes: config.global_controls.cb_half_open_probes,
          },
        },
        Date.now(),
      );
      if (!gate.allowed) {
        errors.push(`${demandId}_${gate.reason}`);
        demandCallsTotal.inc({ demand_id: demandId, result: gate.reason });
        continue;
      }

      const release = await runtime.concurrency.acquire(demandId, deadlineAt);
      if (!release) {
        errors.push(`${demandId}_concurrency_blocked`);
        demandCallsTotal.inc({ demand_id: demandId, result: 'concurrency_blocked' });
        continue;
      }

      const demandUrl = interpolateUrl(demand.vast_url_template, {
        placement_id: placementId,
        ip,
        ua,
        url: pageUrl,
        cb: query.cb || String(Date.now()),
      });

      try {
        const fetched = await fetchDemandVast({
          demand,
          startUrl: demandUrl,
          wrapperDepthMax: Number(config.global_controls.wrapper_depth_max),
          deadlineAt,
          errors,
        });

        if (fetched.ok) {
          await recordDemandSuccess(redis, demandId);
          await recordImpression(redis, uid, placementId, Number(freqCap.window_seconds));

          chosenDemandId = demandId;
          const latency = Date.now() - startedAt;
          requestsTotal.inc({ outcome: 'filled' });
          requestLatencyMs.observe({ outcome: 'filled' }, latency);
          demandCallsTotal.inc({ demand_id: demandId, result: 'success' });

          logRequest(fastify, {
            requestId: request.id,
            placementId,
            ip,
            outcome: 'filled',
            chosenDemandId,
            latency,
            errors,
          });

          reply.header('Content-Type', 'application/xml');
          return reply.code(200).send(fetched.xml);
        }

        errors.push(`${demandId}_${fetched.reason || 'invalid'}`);
        await recordDemandFailure(redis, demandId, Date.now(), {
          failure_threshold: config.global_controls.cb_failure_threshold,
        });
        demandCallsTotal.inc({ demand_id: demandId, result: fetched.reason || 'invalid' });
      } catch (error) {
        await recordDemandFailure(redis, demandId, Date.now(), {
          failure_threshold: config.global_controls.cb_failure_threshold,
        });
        errors.push(`${demandId}_${error.message || 'unknown_error'}`);
        demandCallsTotal.inc({ demand_id: demandId, result: 'error' });
      } finally {
        release();
      }
    }

    const latency = Date.now() - startedAt;
    requestsTotal.inc({ outcome: 'no_fill' });
    requestLatencyMs.observe({ outcome: 'no_fill' }, latency);

    logRequest(fastify, {
      requestId: request.id,
      placementId,
      ip,
      outcome: 'no_fill',
      chosenDemandId,
      latency,
      errors,
    });

    return reply.code(204).send();
  });
}

function interpolateUrl(template, values) {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
    const raw = values[key] ?? '';
    return encodeURIComponent(String(raw));
  });
}

function extractIp(request, query) {
  const xfwd = request.headers['x-forwarded-for'];
  if (xfwd) {
    return String(xfwd).split(',')[0].trim();
  }
  if (query.ip) {
    return String(query.ip);
  }
  return request.ip || '0.0.0.0';
}

function isAllowedDomain(url, allowedDomains) {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return allowedDomains.some((d) => d.toLowerCase() === hostname);
  } catch {
    return false;
  }
}

function makeFallbackUser(ip, ua) {
  const salt = process.env.UID_SALT || 'default-salt';
  const day = new Date().toISOString().slice(0, 10);
  const hash = crypto.createHash('sha256');
  hash.update(`${salt}:${day}:${ip}:${ua}`);
  return `fp_${hash.digest('hex').slice(0, 24)}`;
}

function logRequest(fastify, { requestId, placementId, ip, outcome, chosenDemandId, latency, errors }) {
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
  fastify.log.info({
    request_id: requestId,
    placement_id: placementId,
    ip_hash: ipHash,
    outcome,
    chosen_demand_id: chosenDemandId,
    latency_ms: latency,
    errors,
  });
}
