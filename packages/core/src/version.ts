/** Compare two "x.y.z" version strings. True when `a` is strictly newer than `b`. */
export function isNewerVersion(a: string, b: string): boolean {
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i];
  }
  return false;
}

/**
 * Which part of the version changed, highest first. For an upgrade this is how big it is:
 * 'major' (1.x.x), 'minor' (x.3.x), 'patch' (x.x.9), or 'none' if identical.
 */
export function versionBumpKind(from: string, to: string): 'major' | 'minor' | 'patch' | 'none' {
  const f = parse(from);
  const t = parse(to);
  if (t[0] !== f[0]) return 'major';
  if (t[1] !== f[1]) return 'minor';
  if (t[2] !== f[2]) return 'patch';
  return 'none';
}

/** "v1.2.3", "1.2", "1.2.3-beta" -> [1, 2, 3]; missing or non-numeric parts become 0. */
function parse(v: string): [number, number, number] {
  const core = v.trim().replace(/^v/i, '').split(/[-+]/, 1)[0];
  const nums = core.split('.').map((n) => {
    const x = Number(n);
    return Number.isFinite(x) ? x : 0;
  });
  return [nums[0] || 0, nums[1] || 0, nums[2] || 0];
}
