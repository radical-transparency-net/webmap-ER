import { DiscoveredLink } from './types';

export interface SitemapParseResult {
  isSitemapIndex: boolean;
  childSitemaps: string[];
  urls: string[];
  signpostingLinks: DiscoveredLink[];
  detectedRelations: string[];
}

function collectSignpostingElements(container: Element): Element[] {
  const candidates = [
    ...Array.from(container.getElementsByTagName('rs:ln')),
    ...Array.from(container.getElementsByTagName('ln')),
    ...Array.from(container.getElementsByTagNameNS('*', 'ln')),
    ...Array.from(container.getElementsByTagName('xhtml:link')),
    ...Array.from(container.getElementsByTagName('link')),
    ...Array.from(container.getElementsByTagNameNS('*', 'link'))
  ];
  return Array.from(new Set(candidates));
}

function extractSignpostingFromContainer(
  container: Element,
  sitemapUrl: string,
  anchorUri: string | undefined,
  result: SitemapParseResult
): void {
  const uniqueLinks = collectSignpostingElements(container);
  uniqueLinks.forEach(l => {
    const rel = l.getAttribute('rel')?.trim();
    const href = l.getAttribute('href')?.trim();
    const type = l.getAttribute('type')?.trim() || undefined;
    const profile = l.getAttribute('profile')?.trim() || undefined;

    if (rel && href) {
      try {
        const target = new URL(href, sitemapUrl).href;
        result.signpostingLinks.push({
          rel,
          target,
          type,
          profile,
          ...(anchorUri ? { anchor: anchorUri } : {}),
          source: 'sitemap-xml'
        });
        if (!result.detectedRelations.includes(rel)) {
          result.detectedRelations.push(rel);
        }
      } catch {}
    }
  });
}

export function parseSitemapXml(xmlContent: string, sitemapUrl: string): SitemapParseResult {
  const result: SitemapParseResult = {
    isSitemapIndex: false,
    childSitemaps: [],
    urls: [],
    signpostingLinks: [],
    detectedRelations: []
  };

  if (!xmlContent || typeof DOMParser === 'undefined') {
    return result;
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlContent, 'text/xml');

    if (doc.querySelector('parsererror')) {
      return result;
    }

    const root = doc.documentElement;
    if (!root) return result;

    const rootTag = (root.localName || root.nodeName || '').toLowerCase();
    if (rootTag.includes('sitemapindex')) {
      result.isSitemapIndex = true;
      const sitemaps = Array.from(doc.getElementsByTagName('sitemap')).concat(
        Array.from(doc.getElementsByTagNameNS('*', 'sitemap'))
      );
      const uniqueSitemaps = Array.from(new Set(sitemaps));

      uniqueSitemaps.forEach(smEl => {
        const locEls = Array.from(smEl.getElementsByTagName('loc')).concat(
          Array.from(smEl.getElementsByTagNameNS('*', 'loc'))
        );
        const loc = locEls[0]?.textContent?.trim();
        let resolvedLoc: string | undefined;
        if (loc) {
          try {
            resolvedLoc = new URL(loc, sitemapUrl).href;
          } catch {
            resolvedLoc = loc;
          }
          result.childSitemaps.push(resolvedLoc);
        }
        extractSignpostingFromContainer(smEl, sitemapUrl, resolvedLoc, result);
      });
      return result;
    }

    // Get all <url> tags
    const urlElements = Array.from(new Set(
      Array.from(doc.getElementsByTagName('url')).concat(
        Array.from(doc.getElementsByTagNameNS('*', 'url'))
      )
    ));

    let count = 0;
    urlElements.forEach(urlEl => {
      const locEls = Array.from(urlEl.getElementsByTagName('loc')).concat(
        Array.from(urlEl.getElementsByTagNameNS('*', 'loc'))
      );
      const loc = locEls[0]?.textContent?.trim();
      let resolvedLoc: string | undefined;
      if (loc) {
        try {
          resolvedLoc = new URL(loc, sitemapUrl).href;
        } catch {
          resolvedLoc = loc;
        }
        if (count < 50) {
          result.urls.push(resolvedLoc);
          count++;
        }
      }

      extractSignpostingFromContainer(urlEl, sitemapUrl, resolvedLoc, result);
    });
  } catch {
    // Graceful handling of any parser exceptions
  }

  return result;
}
