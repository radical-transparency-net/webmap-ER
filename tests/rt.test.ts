import { describe, it, expect } from 'vitest';
import { RT_PATTERNS, RT_ALL_PATTERNS, RT_CHANNELS, getPatternById, searchPatterns } from '../src/core/rt/patterns';

describe('RT Pattern Catalog & Search', () => {
  it('should define 9 diagnostic RT patterns (RT-P01 to RT-P09) and 10 total patterns including RT-P10', () => {
    expect(RT_PATTERNS).toHaveLength(9);
    expect(RT_ALL_PATTERNS).toHaveLength(10);

    const pt01 = getPatternById('PT-01');
    expect(pt01).toBeDefined();
    expect(pt01?.rtCode).toBe('RT-P01');
    expect(pt01?.docUrl).toBe('https://radical-transparency.net/#/patterns/rt-p01');
    expect(pt01?.requiredRelations).toContain('profile');
    expect(pt01?.goal.length).toBeGreaterThan(20);
    expect(pt01?.encodingSnippet).toContain('rel=profile');

    const rt09 = getPatternById('RT-P09');
    expect(rt09?.id).toBe('PT-09');
    expect(rt09?.requiredRelations).toContain('latest-version');

    const rt10 = getPatternById('rt-p10');
    expect(rt10).toBeDefined();
    expect(rt10?.rtCode).toBe('RT-P10');
    expect(rt10?.referenceOnly).toBe(true);
    expect(rt10?.docUrl).toBe('https://radical-transparency.net/#/patterns/rt-p10');
  });

  it('should expose authoritative radical-transparency.net channels', () => {
    expect(RT_CHANNELS.home).toBe('https://radical-transparency.net/');
    expect(RT_CHANNELS.patterns).toBe('https://radical-transparency.net/#/patterns');
    expect(RT_CHANNELS.tools).toBe('https://radical-transparency.net/#/tools');
    expect(RT_CHANNELS.semanticAssets).toBe('https://radical-transparency.net/#/semantic-assets');
    expect(RT_CHANNELS.community).toBe('https://radical-transparency.net/#/community');
  });

  it('should search patterns across codes, relations, standards, and keywords', () => {
    expect(searchPatterns('')).toHaveLength(10);
    expect(searchPatterns('RFC 5829').map(p => p.rtCode)).toContain('RT-P09');
    expect(searchPatterns('cite-as').map(p => p.rtCode)).toContain('RT-P04');
    expect(searchPatterns('sidecar').map(p => p.rtCode)).toEqual(['RT-P10']);
    expect(searchPatterns('nonexistent-xyz-token')).toHaveLength(0);
  });
});
