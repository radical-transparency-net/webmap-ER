import { DiscoveredLink } from './types';
import { parseLinkHeader } from './header-parser';

function resolveMaybeRelative(raw: string, baseUrl?: string): string {
  if (!baseUrl) return raw;
  try {
    return new URL(raw, baseUrl).href;
  } catch {
    return raw;
  }
}

function normalizeProfile(profile: unknown): string | undefined {
  if (typeof profile === 'string') return profile;
  if (Array.isArray(profile)) {
    const first = profile.find((p): p is string => typeof p === 'string' && p.trim().length > 0);
    return first;
  }
  return undefined;
}

export function parseLinksetJson(jsonPayload: any, baseUrl?: string): DiscoveredLink[] {
  const links: DiscoveredLink[] = [];
  if (!jsonPayload || !jsonPayload.linkset || !Array.isArray(jsonPayload.linkset)) {
    return links;
  }

  for (const item of jsonPayload.linkset) {
    const anchor = typeof item.anchor === 'string' && item.anchor.trim()
      ? resolveMaybeRelative(item.anchor.trim(), baseUrl)
      : undefined;
    for (const [relKey, targets] of Object.entries(item)) {
      if (relKey === 'anchor' || !Array.isArray(targets)) continue;
      for (const t of targets as any[]) {
        if (t && t.href) {
          links.push({
            target: resolveMaybeRelative(String(t.href).trim(), baseUrl),
            rel: relKey,
            type: typeof t.type === 'string' ? t.type : undefined,
            profile: normalizeProfile(t.profile),
            anchor,
            source: 'linkset'
          });
        }
      }
    }
  }
  return links;
}

export function parseLinksetText(textPayload: string, baseUrl: string): DiscoveredLink[] {
  if (!textPayload || typeof textPayload !== 'string' || !textPayload.trim()) {
    return [];
  }
  const normalized = textPayload.replace(/\r?\n\s*/g, ' ').trim();
  return parseLinkHeader(normalized, baseUrl).map(link => ({
    ...link,
    source: 'linkset' as const
  }));
}
