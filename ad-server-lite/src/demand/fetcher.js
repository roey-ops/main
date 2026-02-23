import { XMLParser } from 'fast-xml-parser';
import { request } from 'undici';
import { assertSafeUrl } from '../security/ssrf.js';

const parser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true,
  parseTagValue: false,
});

export async function fetchDemandVast({
  demand,
  startUrl,
  wrapperDepthMax,
  deadlineAt,
  errors,
}) {
  return resolveVastWaterfall({
    initialUrl: startUrl,
    wrapperDepthMax,
    deadlineAt,
    fetchXml: (url, remainingMs) => fetchVastXml(url, Math.min(remainingMs, Number(demand.timeout_ms))),
    allowedHosts: demand.allowed_hosts,
    errors,
  });
}

export async function inspectDemandTag({
  initialUrl,
  allowedHosts,
  wrapperDepthMax,
  timeoutMs,
}) {
  let currentUrl = initialUrl;
  let wrapperDepthResolved = 0;
  const seen = new Set();

  for (let depth = 0; depth <= wrapperDepthMax; depth += 1) {
    if (seen.has(currentUrl)) {
      return { ok: false, reason: 'wrapper_loop_detected' };
    }
    seen.add(currentUrl);

    const safe = await assertSafeUrl(currentUrl, allowedHosts);
    if (!safe.ok) {
      return { ok: false, reason: `ssrf_${safe.reason}` };
    }

    const xml = await fetchVastXml(currentUrl, timeoutMs);
    const parsed = parseVast(xml);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason };
    }

    if (parsed.type === 'inline') {
      return {
        ok: true,
        summary: {
          type: 'inline',
          wrapper_depth_resolved: wrapperDepthResolved,
          has_media_file: true,
        },
      };
    }

    wrapperDepthResolved += 1;
    if (depth === wrapperDepthMax) {
      return { ok: false, reason: 'wrapper_depth_exceeded' };
    }
    currentUrl = parsed.wrapperUrl;
  }

  return { ok: false, reason: 'unknown' };
}

export async function resolveVastWaterfall({
  initialUrl,
  wrapperDepthMax,
  deadlineAt,
  fetchXml,
  allowedHosts,
  errors = [],
}) {
  let currentUrl = initialUrl;

  for (let depth = 0; depth <= wrapperDepthMax; depth += 1) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs < 50) {
      errors.push('deadline_exceeded');
      return { ok: false, reason: 'deadline_exceeded' };
    }

    const safe = await assertSafeUrl(currentUrl, allowedHosts);
    if (!safe.ok) {
      errors.push(`ssrf_${safe.reason}`);
      return { ok: false, reason: safe.reason };
    }

    let xml;
    try {
      xml = await fetchXml(currentUrl, remainingMs);
    } catch (error) {
      errors.push(error.message || 'fetch_failed');
      return { ok: false, reason: 'fetch_failed' };
    }

    const parsed = parseVast(xml);
    if (!parsed.ok) {
      errors.push(parsed.reason);
      return { ok: false, reason: parsed.reason };
    }

    if (parsed.type === 'inline') {
      return { ok: true, xml };
    }

    if (depth === wrapperDepthMax) {
      errors.push('wrapper_depth_exceeded');
      return { ok: false, reason: 'wrapper_depth_exceeded' };
    }

    currentUrl = parsed.wrapperUrl;
  }

  return { ok: false, reason: 'unknown' };
}

export function parseVast(xml) {
  let parsed;
  try {
    parsed = parser.parse(xml);
  } catch {
    return { ok: false, reason: 'xml_parse_failed' };
  }

  const vast = parsed?.VAST;
  const ad = firstItem(vast?.Ad);
  if (!ad) {
    return { ok: false, reason: 'missing_ad' };
  }

  const inline = ad.InLine;
  if (inline) {
    const creatives = firstItem(inline.Creatives?.Creative);
    const mediaFiles = creatives?.Linear?.MediaFiles?.MediaFile;
    if (!mediaFiles) {
      return { ok: false, reason: 'missing_mediafile' };
    }
    return { ok: true, type: 'inline' };
  }

  const wrapper = ad.Wrapper;
  if (wrapper) {
    const uri = wrapper.VASTAdTagURI;
    const wrapperUrl = typeof uri === 'string' ? uri.trim() : '';
    if (!wrapperUrl) {
      return { ok: false, reason: 'missing_wrapper_uri' };
    }
    return { ok: true, type: 'wrapper', wrapperUrl };
  }

  return { ok: false, reason: 'missing_inline_or_wrapper' };
}

async function fetchVastXml(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { statusCode, body } = await request(url, {
      method: 'GET',
      headers: { Accept: 'application/xml,text/xml,*/*' },
      signal: controller.signal,
      throwOnError: false,
    });

    if (statusCode !== 200) {
      throw new Error(`status_${statusCode}`);
    }

    return await body.text();
  } finally {
    clearTimeout(timer);
  }
}

function firstItem(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}
