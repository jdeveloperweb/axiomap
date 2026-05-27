import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/index.js';

describe('@axiomap/core', () => {
  it('exposes a semver-like version string', () => {
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
