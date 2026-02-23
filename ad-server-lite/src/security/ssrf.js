import dns from 'node:dns/promises';
import net from 'node:net';

export function isHostnameAllowed(hostname, allowedHosts = []) {
  const normalized = hostname.toLowerCase();
  return allowedHosts.some((host) => host.toLowerCase() === normalized);
}

export function isPrivateIp(ip) {
  if (!net.isIP(ip)) return true;

  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }

  const normalized = ip.toLowerCase();
  return (
    normalized === '::1' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80')
  );
}

export async function assertSafeUrl(urlString, allowedHosts, resolveDns = dns.lookup) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { ok: false, reason: 'invalid_scheme' };
  }

  if (!isHostnameAllowed(parsed.hostname, allowedHosts)) {
    return { ok: false, reason: 'host_not_allowlisted' };
  }

  if (net.isIP(parsed.hostname)) {
    if (isPrivateIp(parsed.hostname)) {
      return { ok: false, reason: 'private_ip_blocked' };
    }
    return { ok: true };
  }

  let records;
  try {
    records = await resolveDns(parsed.hostname, { all: true });
  } catch {
    return { ok: false, reason: 'dns_resolution_failed' };
  }

  if (!records.length) {
    return { ok: false, reason: 'dns_empty' };
  }

  if (records.some((record) => isPrivateIp(record.address))) {
    return { ok: false, reason: 'private_ip_blocked' };
  }

  return { ok: true };
}
