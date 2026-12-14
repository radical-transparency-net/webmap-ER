import { DiscoveredLink, ExtractionResult } from './types';
import { extractContentTypeProfile, parseLinkHeader } from './header-parser';
import { parseLinksetJson, parseLinksetText } from './linkset';

export interface ExtractOptions {
  followTargets?: boolean;
  maxTargetFetches?: number;
  maxLinksetFetches?: number;
}

const LINKSET_ACCEPT = 'application/linkset+json, application/linkset;q=0.9';
const HTML_ACCEPT = 'text/html, application/xhtml+xml;q=0.9, */*;q=0.1';
const RDF_ACCEPT = 'text/turtle, application/ld+json;q=0.9, application/rdf+xml;q=0.8, */*;q=0.1';
const TARGET_FOLLOW_ACCEPT = 'application/linkset+json, text/html;q=0.9, text/turtle;q=0.8, application/ld+json;q=0.8, */*;q=0.1';

const IGNORED_HTML_RELS = new Set([
  'stylesheet',
  'alternate stylesheet',
  'icon',
  'shortcut icon',
  'apple-touch-icon',
  'preload',
  'prefetch',
  'dns-prefetch',
  'preconnect',
  'prerender',
  'manifest',
  'mask-icon',
  'modulepreload'
]);

const FOLLOWABLE_RELS = new Set([
  'profile',
  'alternate',
  'describedby',
  'describes',
  'collection',
  'api-catalog',
  'item'
]);

const BINARY_EXT_RE = /\.(zip|gz|tar|png|jpe?g|gif|webp|pdf|nc|parquet|csv|bin|exe)(\?|#|$)/i;
const LINKSET_EXT_RE = /\.(ls|linkset)\.json(\?|#|$)|\.linkset(\?|#|$)/i;

const SOURCE_PRIORITY: Record<DiscoveredLink['source'], number> = {
  'link-header': 0,
  'linkset': 1,
  'html-link': 2,
  'conneg': 3,
  'script-rdf': 4,
  'sitemap-xml': 5
};

function stripTrailingSlash(uri: string): string {
  return uri.endsWith('/') && uri.length > 1 ? uri.slice(0, -1) : uri;
}

function isLinksetCandidate(link: DiscoveredLink): boolean {
  const rel = link.rel.toLowerCase().trim();
  if (rel === 'linkset') return true;
  if (rel === 'item') {
    const type = (link.type || '').toLowerCase();
    return type.includes('linkset') || LINKSET_EXT_RE.test(link.target);
  }
  return false;
}

function tryParseJsonLinkset(bodyText: string, effectiveUrl: string): DiscoveredLink[] | null {
  const trimmed = bodyText.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && Array.isArray(parsed.linkset)) {
      return parseLinksetJson(parsed, effectiveUrl);
    }
  } catch {
    // Not valid JSON linkset
  }
  return null;
}

function isTextLinksetPayload(ct: string, effectiveUrl: string, bodyText: string, isLinksetProbe: boolean): boolean {
  if (ct.includes('application/linkset') && !ct.includes('json')) return true;
  if (LINKSET_EXT_RE.test(effectiveUrl) && !effectiveUrl.toLowerCase().includes('.json') && /^\s*<[^>]+>\s*;/.test(bodyText)) {
    return true;
  }
  if (isLinksetProbe && /^\s*<[^>]+>\s*;/.test(bodyText)) return true;
  return false;
}

function pushRdfBody(
  rdfBodies: ExtractionResult['rdfBodies'],
  format: string,
  content: string,
  source: string
): void {
  if (!content || !content.trim()) return;
  if (rdfBodies.some(b => b.content === content)) return;
  rdfBodies.push({ format, content, source });
}

function extractFromResponsePayload(
  response: Response,
  requestUrl: string,
  bodyText: string,
  result: ExtractionResult,
  fetchedLinksets: Set<string>,
  options: {
    defaultAnchor?: string;
    isLinksetProbe?: boolean;
    rootSeedUrl: string;
  }
): DiscoveredLink[] {
  const discovered: DiscoveredLink[] = [];
  const effectiveUrl = response.url || requestUrl;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  const anchorOverride = options.defaultAnchor;

  const applyDefaultAnchor = (link: DiscoveredLink): DiscoveredLink => {
    if (link.anchor || !anchorOverride) return link;
    return { ...link, anchor: anchorOverride };
  };

  // 1. Parse HTTP Link Header
  const linkHeader = response.headers.get('Link') || response.headers.get('link');
  if (linkHeader) {
    const headerLinks = parseLinkHeader(linkHeader, effectiveUrl).map(applyDefaultAnchor);
    discovered.push(...headerLinks);
    if (!anchorOverride) {
      result.trace.push({
        strategy: 'http-link-header',
        success: true,
        message: `Found ${headerLinks.length} relations in HTTP Link header.`
      });
    }
  } else if (!anchorOverride && !result.trace.some(t => t.strategy === 'http-link-header')) {
    result.trace.push({
      strategy: 'http-link-header',
      success: false,
      message: 'No HTTP Link header exposed by server.'
    });
  }

  // 2. Content-Type; profile="..." (RT-P01 Postel variant)
  const ctProfile = extractContentTypeProfile(response.headers.get('content-type'), effectiveUrl);
  if (ctProfile) {
    discovered.push(applyDefaultAnchor(ctProfile));
  }

  if (!bodyText) return discovered;

  // 3. Linkset body (JSON or text)
  const jsonLinkset = (ct.includes('linkset+json') || ct.includes('json'))
    ? tryParseJsonLinkset(bodyText, effectiveUrl)
    : (options.isLinksetProbe ? tryParseJsonLinkset(bodyText, effectiveUrl) : null);

  if (jsonLinkset) {
    discovered.push(...jsonLinkset);
    fetchedLinksets.add(effectiveUrl);
    fetchedLinksets.add(requestUrl);
    result.trace.push({
      strategy: 'linkset-json',
      success: true,
      message: `Parsed ${jsonLinkset.length} links from JSON linkset (${effectiveUrl}).`
    });
    return discovered;
  }

  if (isTextLinksetPayload(ct, effectiveUrl, bodyText, !!options.isLinksetProbe)) {
    const textLinks = parseLinksetText(bodyText, effectiveUrl);
    if (textLinks.length > 0) {
      discovered.push(...textLinks);
      fetchedLinksets.add(effectiveUrl);
      fetchedLinksets.add(requestUrl);
      result.trace.push({
        strategy: 'linkset-text',
        success: true,
        message: `Parsed ${textLinks.length} links from text linkset (${effectiveUrl}).`
      });
      return discovered;
    }
  }

  // 4. HTML <link> tags & embedded JSON-LD scripts
  if (ct.includes('text/html') && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(bodyText, 'text/html');
    const linkElements = doc.querySelectorAll('link[rel][href]');
    const normalizedSeed = stripTrailingSlash(options.rootSeedUrl);

    linkElements.forEach(el => {
      const rawRel = (el.getAttribute('rel') || '').trim();
      if (!rawRel || IGNORED_HTML_RELS.has(rawRel.toLowerCase())) return;

      const href = el.getAttribute('href') || '';
      const type = el.getAttribute('type') || undefined;
      const profile = el.getAttribute('profile') || undefined;

      let resolved: string;
      try {
        resolved = new URL(href, effectiveUrl).href;
      } catch {
        return;
      }

      const relTokens = rawRel.split(/\s+/).map(t => t.trim()).filter(Boolean);
      for (const rel of relTokens) {
        if (IGNORED_HTML_RELS.has(rel.toLowerCase())) continue;

        let explicitAnchor = anchorOverride;
        if (
          !explicitAnchor &&
          rel.toLowerCase() === 'self' &&
          effectiveUrl !== options.rootSeedUrl &&
          stripTrailingSlash(resolved) === normalizedSeed
        ) {
          // Preserve RT-P03 variant -> concept rel="self" backlink across 303 redirect
          explicitAnchor = effectiveUrl;
        }

        discovered.push({
          target: resolved,
          rel,
          type,
          profile,
          ...(explicitAnchor ? { anchor: explicitAnchor } : {}),
          source: 'html-link'
        });
      }
    });

    const scriptElements = doc.querySelectorAll('script[type="application/ld+json"]');
    scriptElements.forEach(s => {
      if (s.textContent) {
        pushRdfBody(result.rdfBodies, 'application/ld+json', s.textContent, 'embedded-script');
      }
    });
  } else if (
    ct.includes('application/ld+json') ||
    ct.includes('text/turtle') ||
    ct.includes('application/rdf+xml')
  ) {
    pushRdfBody(result.rdfBodies, ct, bodyText, 'conneg');
  }

  return discovered;
}

function dedupeLinks(links: DiscoveredLink[], rootUrl: string): DiscoveredLink[] {
  const map = new Map<string, DiscoveredLink>();

  for (const link of links) {
    const anchorKey = (link.anchor || rootUrl).trim();
    const relKey = link.rel.toLowerCase().trim();
    const targetKey = link.target.trim();
    const key = `${anchorKey}|${relKey}|${targetKey}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...link });
      continue;
    }

    const existingPrio = SOURCE_PRIORITY[existing.source] ?? 99;
    const incomingPrio = SOURCE_PRIORITY[link.source] ?? 99;
    const primary = incomingPrio < existingPrio ? link : existing;
    const secondary = incomingPrio < existingPrio ? existing : link;

    map.set(key, {
      ...primary,
      type: primary.type || secondary.type,
      profile: primary.profile || secondary.profile,
      anchor: primary.anchor || secondary.anchor
    });
  }

  return Array.from(map.values());
}

export async function extractResourceLinks(
  url: string,
  fetchFn: typeof fetch = window.fetch.bind(window),
  options: ExtractOptions = {}
): Promise<ExtractionResult> {
  const followTargets = options.followTargets ?? true;
  const maxTargetFetches = options.maxTargetFetches ?? 6;
  const maxLinksetFetches = options.maxLinksetFetches ?? 8;

  const result: ExtractionResult = {
    url,
    status: 0,
    contentType: '',
    links: [],
    rdfBodies: [],
    trace: [],
    corsBlocked: false
  };

  const rawLinks: DiscoveredLink[] = [];
  const fetchedLinksets = new Set<string>();
  const visitedUrls = new Set<string>([url]);

  // Phase A: Multi-representation content negotiation probing on seed URI
  const seedProbes = [
    { name: 'linkset', accept: LINKSET_ACCEPT, isLinksetProbe: true },
    { name: 'html', accept: HTML_ACCEPT, isLinksetProbe: false },
    { name: 'rdf', accept: RDF_ACCEPT, isLinksetProbe: false }
  ];

  const probeSettled = await Promise.allSettled(
    seedProbes.map(async probe => {
      const resp = await fetchFn(url, { headers: { Accept: probe.accept } });
      let bodyText = '';
      try {
        bodyText = await resp.text();
      } catch {}
      return { probe, resp, bodyText };
    })
  );

  const fulfilledProbes = probeSettled
    .filter((s): s is PromiseFulfilledResult<{ probe: typeof seedProbes[number]; resp: Response; bodyText: string }> => s.status === 'fulfilled')
    .map(s => s.value);

  if (fulfilledProbes.length === 0) {
    const firstErr = probeSettled[0].status === 'rejected' ? probeSettled[0].reason : undefined;
    result.corsBlocked = true;
    result.trace.push({
      strategy: 'fetch',
      success: false,
      message: `Fetch failed. Possible CORS restriction or network error: ${firstErr?.message || 'Unknown error'}`
    });
    return result;
  }

  // Pick primary response metadata (preferring HTML or RDF 200 OK)
  const primaryProbe =
    fulfilledProbes.find(p => p.resp.ok && !p.probe.isLinksetProbe) ||
    fulfilledProbes.find(p => p.resp.ok) ||
    fulfilledProbes[0];
  result.status = primaryProbe.resp.status;
  result.contentType = primaryProbe.resp.headers.get('content-type') || '';

  for (const { probe, resp, bodyText } of fulfilledProbes) {
    if (resp.url) visitedUrls.add(resp.url);
    const hasLinkHeader = Boolean(resp.headers.get('Link') || resp.headers.get('link'));
    if (!resp.ok && !hasLinkHeader) continue;

    const extracted = extractFromResponsePayload(resp, url, bodyText, result, fetchedLinksets, {
      isLinksetProbe: probe.isLinksetProbe,
      rootSeedUrl: url
    });
    rawLinks.push(...extracted);
  }

  // Phase B: Linkset & RT-P08 recursive split-linkset harvesting
  const linksetQueue: string[] = [];
  const enqueueLinksetsFrom = (items: DiscoveredLink[]) => {
    for (const item of items) {
      if (
        isLinksetCandidate(item) &&
        !fetchedLinksets.has(item.target) &&
        !linksetQueue.includes(item.target)
      ) {
        linksetQueue.push(item.target);
      }
    }
  };

  const drainLinksetQueue = async () => {
    while (linksetQueue.length > 0 && fetchedLinksets.size < maxLinksetFetches) {
      const targetUrl = linksetQueue.shift()!;
      if (fetchedLinksets.has(targetUrl)) continue;
      fetchedLinksets.add(targetUrl);
      visitedUrls.add(targetUrl);

      try {
        const lsRes = await fetchFn(targetUrl, {
          headers: { Accept: LINKSET_ACCEPT }
        });
        if (!lsRes.ok) continue;
        const lsEffectiveUrl = lsRes.url || targetUrl;
        visitedUrls.add(lsEffectiveUrl);
        fetchedLinksets.add(lsEffectiveUrl);

        let lsBody = '';
        try {
          lsBody = await lsRes.text();
        } catch {}
        if (!lsBody) continue;

        const ct = (lsRes.headers.get('content-type') || '').toLowerCase();
        const jsonLinks = (ct.includes('json') || lsBody.trim().startsWith('{'))
          ? tryParseJsonLinkset(lsBody, lsEffectiveUrl)
          : null;

        if (jsonLinks) {
          rawLinks.push(...jsonLinks);
          enqueueLinksetsFrom(jsonLinks);
          result.trace.push({
            strategy: 'linkset-fetch',
            success: true,
            message: `Fetched ${jsonLinks.length} links from JSON linkset ${targetUrl}.`
          });
        } else if (isTextLinksetPayload(ct, lsEffectiveUrl, lsBody, true)) {
          const textLinks = parseLinksetText(lsBody, lsEffectiveUrl);
          if (textLinks.length > 0) {
            rawLinks.push(...textLinks);
            enqueueLinksetsFrom(textLinks);
            result.trace.push({
              strategy: 'linkset-fetch',
              success: true,
              message: `Fetched ${textLinks.length} links from text linkset ${targetUrl}.`
            });
          }
        }
      } catch {
        // Ignore individual linkset fetch failures
      }
    }
  };

  enqueueLinksetsFrom(rawLinks);
  await drainLinksetQueue();

  // Phase C: Bounded 1-hop follow on discovered RT targets
  if (followTargets && maxTargetFetches > 0) {
    const candidateTargets: string[] = [];
    for (const l of rawLinks) {
      const relLower = l.rel.toLowerCase().trim();
      if (!FOLLOWABLE_RELS.has(relLower)) continue;
      if (!/^https?:\/\//i.test(l.target)) continue;
      if (visitedUrls.has(l.target) || candidateTargets.includes(l.target)) continue;
      if (BINARY_EXT_RE.test(l.target)) continue;
      candidateTargets.push(l.target);
      if (candidateTargets.length >= maxTargetFetches) break;
    }

    if (candidateTargets.length > 0) {
      const targetResults = await Promise.allSettled(
        candidateTargets.map(async targetUrl => {
          visitedUrls.add(targetUrl);
          const resp = await fetchFn(targetUrl, {
            headers: { Accept: TARGET_FOLLOW_ACCEPT }
          });
          let body = '';
          try {
            body = await resp.text();
          } catch {}
          return { targetUrl, resp, body };
        })
      );

      for (const settled of targetResults) {
        if (settled.status !== 'fulfilled') continue;
        const { targetUrl, resp, body } = settled.value;
        if (!resp.ok) continue;

        const hopLinks = extractFromResponsePayload(resp, targetUrl, body, result, fetchedLinksets, {
          defaultAnchor: targetUrl,
          isLinksetProbe: false,
          rootSeedUrl: url
        });
        rawLinks.push(...hopLinks);
        enqueueLinksetsFrom(hopLinks);
      }

      if (linksetQueue.length > 0) {
        await drainLinksetQueue();
      }
    }
  }

  result.links = dedupeLinks(rawLinks, url);
  return result;
}
