export function interpolateDemandUrl(template, values) {
  const withCurly = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
    const raw = values[key] ?? '';
    return encodeURIComponent(String(raw));
  });

  try {
    const parsed = new URL(withCurly);
    for (const [param, current] of parsed.searchParams.entries()) {
      if (current === '[REPLACE]') {
        const replacement = values[param] ?? '';
        parsed.searchParams.set(param, String(replacement));
      }
    }
    return parsed.toString();
  } catch {
    return withCurly;
  }
}
