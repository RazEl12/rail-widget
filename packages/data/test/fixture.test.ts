import { describe, expect, it } from 'vitest';
import { estimatePosition, validateTrip } from '@rail/core';
import { FixtureSource, sampleTransferTrip, sampleTrip } from '../src/index.js';

describe('fixture source', () => {
  it('produces valid trips', () => {
    expect(() => validateTrip(sampleTrip(new Date()))).not.toThrow();
    expect(() => validateTrip(sampleTransferTrip(new Date()))).not.toThrow();
  });
  it('works end to end with the engine', async () => {
    const src = new FixtureSource(3);
    const start = new Date(Date.UTC(2026, 10, 30, 8, 0));
    const [trip] = await src.searchTrips('a', 'b', start);
    const rt = await src.fetchRealtime(trip);
    const p = estimatePosition(trip, start.getTime() + 40 * 60_000, { ...rt, fetchedAt: start.getTime() + 39 * 60_000 });
    expect(p.state).toBe('moving');
    expect(p.confidence).toBe('live');
  });
});
