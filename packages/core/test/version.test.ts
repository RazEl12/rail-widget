import { describe, expect, it } from 'vitest';
import { isNewerVersion } from '../src/version.js';

describe('isNewerVersion', () => {
  it('compares each part', () => {
    expect(isNewerVersion('0.2.4', '0.2.3')).toBe(true);
    expect(isNewerVersion('0.3.0', '0.2.9')).toBe(true);
    expect(isNewerVersion('1.0.0', '0.9.9')).toBe(true);
  });

  it('is false for the same or older versions', () => {
    expect(isNewerVersion('0.2.3', '0.2.3')).toBe(false);
    expect(isNewerVersion('0.2.3', '0.2.4')).toBe(false);
    expect(isNewerVersion('0.2.0', '0.10.0')).toBe(false); // 2 < 10, not string order
  });

  it('ignores a leading v and a pre-release suffix', () => {
    expect(isNewerVersion('v0.2.4', '0.2.3')).toBe(true);
    expect(isNewerVersion('0.2.4-beta', '0.2.3')).toBe(true);
    expect(isNewerVersion('0.2.3', 'v0.2.3')).toBe(false);
  });

  it('treats a missing patch as 0', () => {
    expect(isNewerVersion('0.3', '0.2.9')).toBe(true);
    expect(isNewerVersion('0.2', '0.2.0')).toBe(false);
  });
});
