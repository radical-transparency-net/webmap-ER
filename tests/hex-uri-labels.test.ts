import { describe, it, expect } from 'vitest';
import {
  canonicalizeStationUri,
  extractSeedStem,
  extractContextualLabel,
  elideSeedPrefix,
  formatStationLabelLines,
  disambiguateStationLabels
} from '../src/ui/graph/hex-lace/uri-labels';

describe('Canonical URI Deduplication & Smart Contextual Station Labels', () => {
  it('merges http/https, uppercase hosts, default ports, and trailing slashes into one canonical key', () => {
    const a = canonicalizeStationUri('http://VLIZ.BE:80/arms-mbon.jsonld/');
    const b = canonicalizeStationUri('https://vliz.be:443/arms-mbon.jsonld?b=2&a=1');
    const c = canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld?a=1&b=2#');
    const aSameQuery = canonicalizeStationUri('http://VLIZ.BE/arms-mbon.jsonld/?a=1&b=2');

    expect(aSameQuery.key).toBe(b.key);
    expect(b.key).toBe(c.key);
    expect(a.key).not.toBe(b.key);
    expect(b.preferredUri).toBe('https://vliz.be:443/arms-mbon.jsonld?b=2&a=1');

    // Meaningful non-empty fragment remains distinct
    const frag = canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld#dataset');
    expect(frag.key).not.toBe(canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld').key);

    // Ghosts stay verbatim
    expect(canonicalizeStationUri('ghost-profile')).toEqual({ key: 'ghost-profile', preferredUri: 'ghost-profile' });
  });

  it('adds contextual prefixes to numeric IDs and profile codes', () => {
    expect(extractContextualLabel('https://marineinfo.org/id/dataset/578', 'cite-as')).toBe('dataset: 578');
    expect(extractContextualLabel('https://marineinfo.org/imis/38476', 'alternate')).toBe('imis: 38476');
    expect(extractContextualLabel('https://example.org/578', 'cite-as')).toBe('id: 578');
    expect(extractContextualLabel('https://w3id.org/rt/PT-07', 'profile')).toBe('profile: PT-07');
    expect(extractContextualLabel('https://w3id.org/ro/crate/1.1', 'profile')).toBe('profile: 1.1');
    expect(extractContextualLabel('https://marineinfo.org/', 'describedby')).toBe('marineinfo.org');
  });

  it('elides repeated seed prefixes on long filenames and disambiguates same-basename URIs', () => {
    const stem = extractSeedStem('https://example.org/data/arms-mbon');
    expect(stem).toBe('arms-mbon');
    expect(elideSeedPrefix('arms-mbon.provenance.linkset.json', stem)).toBe('·provenance.linkset.json');
    expect(elideSeedPrefix('arms-mbon.conneg.linkset.json', stem)).toBe('·conneg.linkset.json');
    expect(elideSeedPrefix('arms-mbon.rdf', stem)).toBe('arms-mbon.rdf');

    const subs = disambiguateStationLabels([
      { id: '//vliz.be/catalog', preferredUri: 'https://vliz.be/catalog', primaryLabel: 'catalog' },
      { id: '//marineinfo.org/catalog', preferredUri: 'https://marineinfo.org/catalog', primaryLabel: 'catalog' },
      { id: '//example.org/v1/meta.jsonld', preferredUri: 'https://example.org/v1/meta.jsonld', primaryLabel: 'meta.jsonld' },
      { id: '//example.org/v2/meta.jsonld', preferredUri: 'https://example.org/v2/meta.jsonld', primaryLabel: 'meta.jsonld' }
    ]);
    expect(subs.get('//vliz.be/catalog')).toBe('vliz.be');
    expect(subs.get('//marineinfo.org/catalog')).toBe('marineinfo.org');
    expect(subs.get('//example.org/v1/meta.jsonld')).toBe('v1');
    expect(subs.get('//example.org/v2/meta.jsonld')).toBe('v2');
  });

  it('wraps long labels cleanly onto 2 horizontal lines without cutting format extensions', () => {
    const lines = formatStationLabelLines('·provenance.linkset.json', undefined, 16);
    expect(lines.length).toBe(2);
    expect(lines.join('')).toBe('·provenance.linkset.json');
    expect(lines.join('')).not.toContain('…');

    const single = formatStationLabelLines('arms-mbon.rdf', undefined, 22);
    expect(single).toEqual(['arms-mbon.rdf']);

    const withSub = formatStationLabelLines('catalog', 'vliz.be', 22);
    expect(withSub).toEqual(['catalog', 'vliz.be']);
  });
});
