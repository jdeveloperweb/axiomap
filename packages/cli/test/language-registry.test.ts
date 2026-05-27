import { describe, expect, it } from 'vitest';
import { parseConfigObject } from '@axiomap/core';
import { AVAILABLE_LANGUAGES, buildAnalyzer } from '../src/language-registry.js';

describe('language registry', () => {
  it('exposes the available languages', () => {
    expect(AVAILABLE_LANGUAGES).toContain('typescript');
  });

  it('builds an analyzer for the default (typescript)', () => {
    const config = parseConfigObject({ project: { name: 'x' } });
    expect(typeof buildAnalyzer(config)).toBe('function');
  });

  it('exposes python as available', () => {
    expect(AVAILABLE_LANGUAGES).toContain('python');
  });

  it('builds analyzers for typescript and python together', () => {
    const config = parseConfigObject({
      project: { name: 'x' },
      languages: ['typescript', 'python'],
    });
    expect(typeof buildAnalyzer(config)).toBe('function');
  });

  it('throws a friendly UNSUPPORTED_LANGUAGE error for an unknown language', () => {
    const config = parseConfigObject({ project: { name: 'x' }, languages: ['ruby'] });
    expect(() => buildAnalyzer(config)).toThrow(
      expect.objectContaining({ code: 'UNSUPPORTED_LANGUAGE' }),
    );
  });
});
