import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export function loadConfig(configPath) {
  const resolvedPath = path.resolve(configPath);
  const raw = fs.readFileSync(resolvedPath, 'utf8');
  const parsed = yaml.load(raw);

  if (!parsed || !Array.isArray(parsed.placements) || !Array.isArray(parsed.demand_endpoints)) {
    throw new Error('Invalid config: placements and demand_endpoints are required');
  }

  const placementsById = new Map();
  for (const placement of parsed.placements) {
    placementsById.set(placement.placement_id, placement);
  }

  const demandById = new Map();
  for (const demand of parsed.demand_endpoints) {
    demandById.set(demand.id, demand);
  }

  return {
    ...parsed,
    placementsById,
    demandById,
    configPath: resolvedPath,
  };
}
