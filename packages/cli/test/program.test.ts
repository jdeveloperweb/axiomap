import { describe, expect, it } from 'vitest';
import { VERSION } from '@axiomap/core';
import { buildProgram } from '../src/program.js';

describe('axiomap CLI program', () => {
  it('is named "axiomap"', () => {
    expect(buildProgram().name()).toBe('axiomap');
  });

  it('reports the core version', () => {
    expect(buildProgram().version()).toBe(VERSION);
  });

  it('produces help information mentioning the tagline', () => {
    const help = buildProgram().helpInformation();
    expect(help).toContain('axiomap');
    expect(help).toContain('Codebase intelligence');
  });
});
