import type { Realtime, Stop, Trip } from '@rail/core';
import type { StationInfo, TripSource } from './source.js';

/**
 * Sample Haifa -> Tel Aviv trip for development. Times are made up, relative to `start`.
 * Not a real timetable.
 */
export function sampleTrip(start: Date): Trip {
  const base = start.getTime();
  const at = (min: number) => base + min * 60_000;
  const s = (id: string, name: string, arr: number | null, dep: number | null): Stop => ({
    stationId: id,
    name,
    arrival: arr == null ? null : at(arr),
    departure: dep == null ? null : at(dep),
  });
  return {
    id: `sample-haifa-tlv-${base}`,
    legs: [
      {
        trainNumber: 'SAMPLE-1',
        stops: [
          s('haifa', 'חיפה מרכז השמונה', null, 0),
          s('hof-hacarmel', 'חוף הכרמל', 8, 9),
          s('binyamina', 'בנימינה', 28, 29),
          s('netanya', 'נתניה', 47, 48),
          s('herzliya', 'הרצליה', 59, 60),
          s('tlv', 'תל אביב סבידור', 69, null),
        ],
      },
    ],
  };
}

/** Sample trip with a transfer: Netanya -> Tel Aviv, change to a train to Jerusalem. Made-up times. */
export function sampleTransferTrip(start: Date): Trip {
  const base = start.getTime();
  const at = (min: number | null) => (min == null ? null : base + min * 60_000);
  const s = (id: string, name: string, arr: number | null, dep: number | null): Stop => ({ stationId: id, name, arrival: at(arr), departure: at(dep) });
  return {
    id: `sample-transfer-${base}`,
    legs: [
      { trainNumber: 'SAMPLE-A', stops: [s('netanya', 'נתניה', null, 0), s('herzliya', 'הרצליה', 11, 12), s('tlv-hahagana', 'תל אביב ההגנה', 24, null)] },
      { trainNumber: 'SAMPLE-B', stops: [s('tlv-hahagana', 'תל אביב ההגנה', null, 32), s('ben-gurion', 'נתב״ג', 42, 43), s('jlm-navon', 'ירושלים יצחק נבון', 67, null)] },
    ],
  };
}

export class FixtureSource implements TripSource {
  constructor(private delayMinutes = 3, private withTransfer = false) {}
  async searchTrips(_from: string, _to: string, when: Date): Promise<Trip[]> {
    return [this.withTransfer ? sampleTransferTrip(when) : sampleTrip(when)];
  }
  async listStations(): Promise<StationInfo[]> {
    const m = new Map<string, string>();
    for (const t of [sampleTrip(new Date()), sampleTransferTrip(new Date())])
      for (const leg of t.legs) for (const s of leg.stops) m.set(s.stationId, s.name);
    return [...m].map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, 'he'));
  }

  async fetchRealtime(trip: Trip): Promise<Realtime> {
    const delays: Record<string, number> = {};
    for (const leg of trip.legs) delays[leg.trainNumber] = this.delayMinutes;
    return { delays, fetchedAt: Date.now() };
  }
}
