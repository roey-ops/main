import { ConcurrencyManager } from './controls/concurrency.js';

export function createRuntimeState(initialRuntime) {
  return {
    runtime: initialRuntime,
    version: 1,
  };
}

export function buildRuntime(config) {
  validateConfig(config);

  const placementsById = new Map();
  for (const placement of config.placements) {
    placementsById.set(placement.placement_id, { ...placement });
  }

  const demandById = new Map();
  for (const demand of config.demand_endpoints) {
    demandById.set(demand.id, { ...demand });
  }

  const perDemandConcurrency = Object.fromEntries(
    config.demand_endpoints.map((d) => [d.id, Number(d.max_concurrent || 10)]),
  );

  const concurrency = new ConcurrencyManager(
    Number(config.global_controls.max_concurrent_fetches),
    perDemandConcurrency,
  );

  return Object.freeze({
    config: Object.freeze({
      ...config,
      placementsById,
      demandById,
    }),
    concurrency,
  });
}

export function swapRuntime(state, nextRuntime) {
  state.runtime = nextRuntime;
  state.version += 1;
}

export function validateConfig(config) {
  if (!config || !Array.isArray(config.placements) || !Array.isArray(config.demand_endpoints)) {
    throw new Error('invalid config shape');
  }

  if (!config.global_controls) {
    throw new Error('missing global_controls');
  }

  if (Number(config.global_controls.overall_deadline_ms) < 100) {
    throw new Error('overall_deadline_ms too low');
  }

  if (Number(config.global_controls.wrapper_depth_max) < 0) {
    throw new Error('wrapper_depth_max must be >= 0');
  }

  const demandIds = new Set(config.demand_endpoints.map((d) => d.id));
  for (const placement of config.placements) {
    if (!placement.placement_id) {
      throw new Error('placement_id required');
    }

    const route = config.routing?.[placement.placement_id] || [];
    for (const demandId of route) {
      if (!demandIds.has(demandId)) {
        throw new Error(`routing references unknown demand ${demandId}`);
      }
    }
  }
}
