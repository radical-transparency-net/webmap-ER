import { DiscoveredLink } from './types';

function resolveUri(raw: string, baseUrl: string): string {
  try {
    return new URL(raw, baseUrl).href;
  } catch {
    return raw;
  }
}

export function parseLinkHeader(headerValue: string | null, baseUrl: string): DiscoveredLink[] {
  if (!headerValue || !headerValue.trim()) return [];
  const normalizedHeader = headerValue.replace(/\r?\n\s*/g, ' ').trim();
  const links: DiscoveredLink[] = [];
  const entries = normalizedHeader.split(/,\s*(?=<)/);

  for (const entry of entries) {
    const match = entry.match(/<([^>]+)>(.*)/s);
    if (!match) continue;
    const rawTarget = match[1].trim();
    const paramsString = match[2];

    const targetUrl = resolveUri(rawTarget, baseUrl);

    const link: DiscoveredLink = {
      target: targetUrl,
      rel: '',
      source: 'link-header'
    };

    const paramRegex = /;\s*([a-zA-Z*_-]+)\s*=\s*(?:"([^"]*)"|([^;,]+))/g;
    let pMatch;
    while ((pMatch = paramRegex.exec(paramsString)) !== null) {
      const key = pMatch[1].toLowerCase();
      const val = (pMatch[2] !== undefined ? pMatch[2] : pMatch[3]?.trim()) || '';
      if (key === 'rel') link.rel = val;
      else if (key === 'type') link.type = val;
      else if (key === 'profile') link.profile = val;
      else if (key === 'anchor' && val) link.anchor = resolveUri(val, baseUrl);
    }

    if (link.rel) {
      const rels = link.rel.split(/\s+/);
      for (const r of rels) {
        if (r.trim()) {
          links.push({ ...link, rel: r.trim() });
        }
      }
    }
  }
  return links;
}

export function extractContentTypeProfile(contentType: string | null, baseUrl: string): DiscoveredLink | null {
  if (!contentType) return null;
  const match = contentType.match(/;\s*profile\s*=\s*(?:"([^"]+)"|([^;\s,]+))/i);
  const rawProfile = (match?.[1] || match?.[2] || '').trim();
  if (!rawProfile) return null;

  return {
    target: resolveUri(rawProfile, baseUrl),
    rel: 'profile',
    source: 'conneg'
  };
}
