// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { extractContentTypeProfile, parseLinkHeader } from '../src/core/wrx/header-parser';
import { parseLinksetJson, parseLinksetText } from '../src/core/wrx/linkset';
import { extractResourceLinks } from '../src/core/wrx/extractor';

describe('wrx Header & Linkset Parsers', () => {
  it('should parse RFC 8288 Link headers with rel, type, and profile', () => {
    const header = '<https://example.org/profile>; rel="profile", </meta.jsonld>; rel="describedby"; type="application/ld+json"';
    const links = parseLinkHeader(header, 'https://example.org/dataset');
    expect(links).toHaveLength(2);
    expect(links[0].target).toBe('https://example.org/profile');
    expect(links[0].rel).toBe('profile');
    expect(links[1].target).toBe('https://example.org/meta.jsonld');
    expect(links[1].rel).toBe('describedby');
    expect(links[1].type).toBe('application/ld+json');
  });

  it('should parse RFC 9264 application/linkset+json and resolve relative URIs when baseUrl is given', () => {
    const json = {
      linkset: [
        {
          anchor: '/dataset',
          'describedby': [
            { href: 'meta.jsonld', type: 'application/ld+json', profile: ['https://w3id.org/ro/crate/1.1'] }
          ]
        }
      ]
    };
    const links = parseLinksetJson(json, 'https://example.org/links/dataset.ls.json');
    expect(links).toHaveLength(1);
    expect(links[0].rel).toBe('describedby');
    expect(links[0].anchor).toBe('https://example.org/dataset');
    expect(links[0].target).toBe('https://example.org/links/meta.jsonld');
    expect(links[0].profile).toBe('https://w3id.org/ro/crate/1.1');
  });

  it('should parse multiline RFC 9264 application/linkset text format', () => {
    const text = `
<https://radical-transparency.net/semantic-assets/weblink/weblink.ttl>
   ; rel="alternate"
   ; type="text/turtle; charset=utf-8"
   ; anchor="https://w3id.org/rt/ns/weblink",
<https://w3id.org/rt/ns/weblink>
   ; rel="self"
   ; anchor="https://radical-transparency.net/semantic-assets/weblink/weblink.ttl"
`;
    const links = parseLinksetText(text, 'https://radical-transparency.net/semantic-assets/weblink/weblink.linkset');
    expect(links).toHaveLength(2);
    expect(links[0]).toMatchObject({
      target: 'https://radical-transparency.net/semantic-assets/weblink/weblink.ttl',
      rel: 'alternate',
      type: 'text/turtle; charset=utf-8',
      anchor: 'https://w3id.org/rt/ns/weblink',
      source: 'linkset'
    });
    expect(links[1]).toMatchObject({
      target: 'https://w3id.org/rt/ns/weblink',
      rel: 'self',
      anchor: 'https://radical-transparency.net/semantic-assets/weblink/weblink.ttl',
      source: 'linkset'
    });
  });

  it('should extract RT-P01 profile parameter from Content-Type header', () => {
    const link = extractContentTypeProfile('application/ld+json; profile="https://w3id.org/ro/crate/1.1"', 'https://example.org/data');
    expect(link).toEqual({
      target: 'https://w3id.org/ro/crate/1.1',
      rel: 'profile',
      source: 'conneg'
    });
  });
});

describe('wrx Multi-Representation & Redirect-Resilient Extractor', () => {
  it('recovers all weblinks across 303 redirect and content negotiation for w3id.org/rt/ns/weblink', async () => {
    const seed = 'https://w3id.org/rt/ns/weblink';
    const base = 'https://radical-transparency.net/semantic-assets/weblink/';

    const linksetJson = JSON.stringify({
      linkset: [
        {
          anchor: seed,
          alternate: [
            { href: `${base}weblink.ttl`, type: 'text/turtle; charset=utf-8' },
            { href: `${base}weblink.jsonld`, type: 'application/ld+json' },
            { href: `${base}index.html`, type: 'text/html; charset=utf-8' }
          ],
          'http://www.w3.org/ns/json-ld#context': [
            { href: `${base}weblink.context.jsonld`, type: 'application/ld+json' }
          ],
          linkset: [
            { href: 'https://w3id.org/rt/ns/weblink.linkset.json', type: 'application/linkset+json' },
            { href: 'https://w3id.org/rt/ns/weblink.linkset', type: 'application/linkset' }
          ]
        },
        {
          anchor: `${base}weblink.ttl`,
          self: [{ href: seed }]
        },
        {
          anchor: `${base}weblink.jsonld`,
          self: [{ href: seed }]
        },
        {
          anchor: `${base}index.html`,
          self: [{ href: seed }]
        }
      ]
    });

    const htmlBody = `<!DOCTYPE html><html><head>
      <link rel="self" href="https://w3id.org/rt/ns/weblink" />
      <link rel="alternate" type="text/turtle" href="weblink.ttl" />
      <link rel="alternate" type="application/ld+json" href="weblink.jsonld" />
      <link rel="http://www.w3.org/ns/json-ld#context" type="application/ld+json" href="weblink.context.jsonld" />
      <link rel="linkset" type="application/linkset+json" href="weblink.linkset.json" />
    </head><body></body></html>`;

    const mockFetch = vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
      const url = String(input);
      const accept = (new Headers(init?.headers).get('accept') || '').toLowerCase();

      if (url === seed) {
        if (accept.includes('application/linkset+json')) {
          return {
            ok: true,
            status: 200,
            url: `${base}weblink.linkset.json`,
            headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
            text: async () => linksetJson
          };
        }
        if (accept.startsWith('text/html')) {
          return {
            ok: true,
            status: 200,
            url: `${base}index.html`,
            headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
            text: async () => htmlBody
          };
        }
        return {
          ok: true,
          status: 200,
          url: `${base}weblink.ttl`,
          headers: new Headers({ 'content-type': 'text/turtle; charset=utf-8' }),
          text: async () => '<https://w3id.org/rt/ns/weblink> a <http://www.w3.org/2002/07/owl#Ontology> .'
        };
      }

      if (url === `${base}weblink.linkset.json` || url === 'https://w3id.org/rt/ns/weblink.linkset.json') {
        return {
          ok: true,
          status: 200,
          url: `${base}weblink.linkset.json`,
          headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
          text: async () => linksetJson
        };
      }

      if (url === 'https://w3id.org/rt/ns/weblink.linkset') {
        return {
          ok: true,
          status: 200,
          url: `${base}weblink.linkset`,
          headers: new Headers({ 'content-type': 'application/octet-stream' }),
          text: async () => `<${base}weblink.ttl>; rel="alternate"; anchor="${seed}"`
        };
      }

      return {
        ok: true,
        status: 200,
        url,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => ''
      };
    });

    const result = await extractResourceLinks(seed, mockFetch as any);
    expect(result.corsBlocked).toBe(false);
    expect(result.links.some(l => l.rel === 'alternate' && l.target === `${base}weblink.ttl`)).toBe(true);
    expect(result.links.some(l => l.rel === 'alternate' && l.target === `${base}weblink.jsonld`)).toBe(true);
    expect(result.links.some(l => l.rel === 'alternate' && l.target === `${base}index.html`)).toBe(true);
    expect(result.links.some(l => l.rel === 'http://www.w3.org/ns/json-ld#context' && l.target === `${base}weblink.context.jsonld`)).toBe(true);
    expect(result.links.some(l => l.rel === 'self' && l.anchor === `${base}weblink.ttl` && l.target === seed)).toBe(true);
    expect(result.links.some(l => l.rel === 'linkset' && l.target === 'https://w3id.org/rt/ns/weblink.linkset.json')).toBe(true);
    expect(result.rdfBodies.some(b => b.format.includes('text/turtle'))).toBe(true);
  });

  it('follows RT-P08 recursive child linksets and bounded 1-hop RT targets safely', async () => {
    const seed = 'https://example.org/dataset';
    const masterLs = 'https://example.org/dataset.ls.json';
    const childLs = 'https://example.org/dataset/profiles.ls.json';
    const profileUri = 'https://example.org/profiles/composite';
    const memberProfile = 'https://example.org/profiles/base';

    const mockFetch = vi.fn().mockImplementation(async (input: string) => {
      const url = String(input);
      if (url === seed) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({
            'content-type': 'text/html',
            'Link': `<${masterLs}>; rel="linkset"; type="application/linkset+json"`
          }),
          text: async () => '<html></html>'
        };
      }
      if (url === masterLs) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/linkset+json' }),
          text: async () => JSON.stringify({
            linkset: [{
              anchor: seed,
              item: [{ href: childLs, type: 'application/linkset+json' }]
            }]
          })
        };
      }
      if (url === childLs) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/linkset+json' }),
          text: async () => JSON.stringify({
            linkset: [{
              anchor: seed,
              profile: [{ href: profileUri }]
            }]
          })
        };
      }
      if (url === profileUri) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({
            'content-type': 'text/turtle',
            'Link': `<${memberProfile}>; rel="http://schema.org/hasPart"`
          }),
          text: async () => ''
        };
      }
      return Promise.reject(new TypeError('CORS blocked on hop-2'));
    });

    const result = await extractResourceLinks(seed, mockFetch as any, { maxTargetFetches: 4 });
    expect(result.corsBlocked).toBe(false);
    expect(result.links.some(l => l.rel === 'profile' && l.target === profileUri)).toBe(true);
    expect(result.links.some(l => l.rel === 'http://schema.org/hasPart' && l.anchor === profileUri && l.target === memberProfile)).toBe(true);
  });
});
