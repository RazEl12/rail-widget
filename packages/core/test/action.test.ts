import { describe, expect, it } from 'vitest';
import { estimatePosition, nextAction, type Stop, type Trip } from '../src/index.js';

const DAY = Date.UTC(2026, 10, 30);
const t = (hhmm: string) => DAY + (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))) * 60_000;
const stop = (name: string, arr: string | null, dep: string | null): Stop => ({ stationId: name, name, arrival: arr ? t(arr) : null, departure: dep ? t(dep) : null });
const trip: Trip = {
  id: 'x',
  legs: [
    { trainNumber: 'A', stops: [stop('Netanya', null, '09:03'), stop('Herzliya', '09:14', '09:15'), stop('TLV', '09:24', null)] },
    { trainNumber: 'B', stops: [stop('TLV', null, '09:35'), stop('BG', '09:45', '09:46'), stop('JLM', '10:10', null)] },
  ],
};
const at = (now: string, delays: Record<string, number> = {}) => {
  const rt = { delays, fetchedAt: t(now) };
  return nextAction(trip, estimatePosition(trip, t(now), rt), rt);
};

describe('nextAction', () => {
  it('before departure: board the first train', () => expect(at('08:55')).toMatchObject({ kind: 'board', time: t('09:03') }));
  it('on the first train: get off to change at the end of the leg, not at the next stop', () => {
    const a = at('09:05');
    expect(a.kind).toBe('change');
    expect(trip.legs[a.at.leg].stops[a.at.stop].name).toBe('TLV');
    expect(a.time).toBe(t('09:24'));
  });
  it('the first train is late: the change is later too', () => expect(at('09:10', { A: 4 })).toMatchObject({ kind: 'change', time: t('09:28') }));
  it('waiting between trains: the next train leaves', () => expect(at('09:30')).toMatchObject({ kind: 'nextTrain', time: t('09:35') }));
  it('on the last train: get off at the destination', () => expect(at('09:50')).toMatchObject({ kind: 'getOff', time: t('10:10') }));
  it('arrived', () => expect(at('10:20').kind).toBe('arrived'));
});
