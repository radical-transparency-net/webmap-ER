export interface CanonicalUriResult {
  key: string;
  preferredUri: string;
}

const GENERIC_PARENTS = new Set(['api', 'id', 'item', 'items', 'resource', 'resources', 'data', 'v1', 'v2']);

/**
 * Normalize a URI into a deterministic canonical key so equivalent http/https,
 * uppercase host, default port, trailing slash, and reordered-query targets merge into one station.
 */
export function canonicalizeStationUri(uri: string): CanonicalUriResult {
  const raw = (uri || '').trim();
  if (!raw || raw.startsWith('ghost-')) {
    return { key: raw, preferredUri: raw };
  }
  try {
    const parsed = new URL(raw);
    const proto = parsed.protocol.toLowerCase();
    const host = parsed.hostname.toLowerCase();
    const isDefaultPort =
      !parsed.port ||
      (proto === 'http:' && parsed.port === '80') ||
      (proto === 'https:' && parsed.port === '443');
    const portPart = isDefaultPort ? '' : `:${parsed.port}`;

    let path = parsed.pathname.replace(/\/{2,}/g, '/');
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }

    const params = Array.from(parsed.searchParams.entries()).sort(
      (a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])
    );
    const query = params.length > 0 ? `?${new URLSearchParams(params).toString()}` : '';
    const hash = parsed.hash && parsed.hash !== '#' ? parsed.hash : '';

    const schemePrefix = proto === 'http:' || proto === 'https:' ? '//' : `${proto}//`;
    return {
      key: `${schemePrefix}${host}${portPart}${path}${query}${hash}`,
      preferredUri: raw
    };
  } catch {
    return { key: raw, preferredUri: raw };
  }
}

/** Extract the final slug or hostname stem from the Seed Hub URI for prefix elision. */
export function extractSeedStem(seedUri: string): string {
  try {
    const parsed = new URL(seedUri);
    const parts = parsed.pathname.split('/').filter(Boolean);
    return (parts[parts.length - 1] || parsed.hostname).toLowerCase();
  } catch {
    return '';
  }
}

/** Extract a concise, entity-aware primary label for a URI target. */
export function extractContextualLabel(uri: string, rel?: string): string {
  try {
    const u = new URL(uri);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 0) {
      return u.hostname;
    }
    const last = parts[parts.length - 1];
    const prev = parts.length >= 2 ? parts[parts.length - 2].toLowerCase() : '';

    if (/^\d+$/.test(last)) {
      const ctx = prev && !GENERIC_PARENTS.has(prev) ? prev : 'id';
      return `${ctx}: ${last}`;
    }

    const normRel = (rel || '').toLowerCase().trim();
    if (/^(rt-)?pt?-?0?\d+$/i.test(last) || normRel === 'profile') {
      return last.toLowerCase().startsWith('profile:') ? last : `profile: ${last}`;
    }

    return last;
  } catch {
    return uri.length > 28 ? `${uri.slice(0, 12)}…${uri.slice(-12)}` : uri;
  }
}

/** Strip a repeated `<seedStem>.` or `<seedStem>-` prefix from long filenames to preserve format suffixes. */
export function elideSeedPrefix(label: string, seedStem: string): string {
  if (!seedStem || label.length <= 20) return label;
  const lower = label.toLowerCase();
  if (lower.startsWith(`${seedStem}.`) || lower.startsWith(`${seedStem}-`)) {
    return `·${label.slice(seedStem.length + 1)}`;
  }
  return label;
}

/**
 * For distinct stations sharing the same primary label, attach a differentiating
 * parent segment or hostname sublabel so readers never confuse two resources.
 */
export function disambiguateStationLabels(
  items: Array<{ id: string; preferredUri: string; primaryLabel: string }>
): Map<string, string> {
  const byLabel = new Map<string, Array<{ id: string; preferredUri: string }>>();
  for (const item of items) {
    const key = item.primaryLabel.toLowerCase();
    const list = byLabel.get(key) || [];
    list.push({ id: item.id, preferredUri: item.preferredUri });
    byLabel.set(key, list);
  }

  const out = new Map<string, string>();
  for (const group of byLabel.values()) {
    if (group.length < 2) continue;
    const hosts = group.map(g => {
      try {
        return new URL(g.preferredUri).hostname.toLowerCase();
      } catch {
        return '';
      }
    });
    const uniqueHosts = new Set(hosts);
    group.forEach((g, idx) => {
      if (uniqueHosts.size === group.length && hosts[idx]) {
        out.set(g.id, hosts[idx]);
        return;
      }
      try {
        const u = new URL(g.preferredUri);
        const segs = u.pathname.split('/').filter(Boolean);
        const qualifier = segs.length >= 2 ? segs[segs.length - 2] : u.hostname;
        out.set(g.id, qualifier || u.hostname);
      } catch {
        // Skip non-URL identifiers
      }
    });
  }
  return out;
}

/** Wrap a label cleanly at delimiter boundaries onto at most 2 horizontal lines without cutting extensions. */
export function formatStationLabelLines(primary: string, sublabel?: string, maxLineChars = 22): string[] {
  const clean = (primary || '').trim();
  if (sublabel) {
    const head = clean.length > maxLineChars + 4 ? `${clean.slice(0, maxLineChars - 6)}…${clean.slice(-8)}` : clean;
    return [head, sublabel];
  }
  if (clean.length <= maxLineChars) {
    return [clean];
  }

  // Prefer delimiter break closest to midpoint where both halves stay balanced
  const mid = clean.length * 0.5;
  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 4; i < clean.length - 3; i++) {
    const ch = clean[i];
    if (ch !== '.' && ch !== '-' && ch !== '_' && ch !== '/') continue;
    const leftLen = i;
    const rightLen = clean.length - i;
    if (leftLen <= maxLineChars && rightLen <= maxLineChars) {
      const score = Math.abs(i - mid);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
  }
  if (bestIdx > 0) {
    return [clean.slice(0, bestIdx), clean.slice(bestIdx)];
  }

  if (clean.length <= maxLineChars * 2) {
    const split = Math.ceil(clean.length / 2);
    return [clean.slice(0, split), clean.slice(split)];
  }

  const head = clean.slice(0, Math.min(18, maxLineChars));
  const tail = clean.slice(-Math.min(18, maxLineChars));
  return [`${head}…`, tail];
}
