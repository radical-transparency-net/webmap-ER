import { DiscoveredLink } from '../wrx/types';

export function generateSitemapXml(resourceUri: string, links: DiscoveredLink[]): string {
  const rsLinks = links
    .map(l => {
      let attr = `rel="${l.rel}" href="${l.target}"`;
      if (l.type) attr += ` type="${l.type}"`;
      return `    <rs:ln ${attr} />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:rs="http://www.openarchives.org/rs/terms/">
  <url>
    <loc>${resourceUri || 'https://example.org/resource'}</loc>
${rsLinks}
  </url>
</urlset>`;
}
