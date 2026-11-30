import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { estimatePosition, validateTrip } from '@rail/core';
import {
  delayFromLocation,
  directTrips,
  groupRides,
  resolveStation,
  stationsFromRows,
  StrideSource,
  trainNumberFromJourneyRef,
  type RideStopRow,
  type VehicleLocationRow,
} from '../src/stride.js';

// Real rows from the Stride API (2026-11-30): two Nahariya -> south rides and one Ben Gurion -> Nahariya ride.
const rows: RideStopRow[] = JSON.parse(readFileSync(new URL('./fixtures/stride-ride-stops.json', import.meta.url), 'utf8'));
const HAIFA = '17016';
const TLV = '17038';
const dayStart = Date.parse('2026-11-30T00:00:00Z');
const dayEnd = Date.parse('2026-12-01T00:00:00Z');

describe('Stride parsing', () => {
  it('finds stations by name and by code', () => {
    const st = stationsFromRows(rows);
    expect(resolveStation(st, 'חיפה מרכז')).toBe(HAIFA);
    expect(resolveStation(st, 'תל אביב מרכז')).toBe(TLV);
    expect(resolveStation(st, TLV)).toBe(TLV);
    expect(() => resolveStation(st, 'אילת')).toThrow();
  });

  it('cleans the double apostrophe in names', () => {
    expect(stationsFromRows(rows).some((s) => s.name === 'נתב״ג')).toBe(true);
  });

  it('builds direct Haifa -> Tel Aviv trips only in the right direction', () => {
    const trips = directTrips(rows, HAIFA, TLV, dayStart, dayEnd);
    expect(trips).toHaveLength(2);
    for (const trip of trips) {
      expect(() => validateTrip(trip)).not.toThrow();
      const s = trip.legs[0].stops;
      expect(s[0].stationId).toBe(HAIFA);
      expect(s.at(-1)!.stationId).toBe(TLV);
      expect(s[0].arrival).toBeNull();
      expect(s.at(-1)!.departure).toBeNull();
      expect(s[0].lat).toBeGreaterThan(32);
      // Until live data names the train, the placeholder must not look like a train number.
      expect(trip.legs[0].trainNumber).not.toMatch(/^\d+$/);
    }
    // Tel Aviv -> Haifa uses the third ride.
    expect(directTrips(rows, TLV, HAIFA, dayStart, dayEnd)).toHaveLength(1);
  });

  it('respects the departure window', () => {
    const trips = directTrips(rows, HAIFA, TLV, dayStart, dayEnd);
    const firstDep = trips[0].legs[0].stops[0].departure!;
    expect(directTrips(rows, HAIFA, TLV, firstDep + 1, dayEnd)).toHaveLength(1);
  });

  it('works with the position engine', () => {
    const [trip] = directTrips(rows, HAIFA, TLV, dayStart, dayEnd);
    const mid = (trip.legs[0].stops[0].departure! + trip.legs[0].stops.at(-1)!.arrival!) / 2;
    const p = estimatePosition(trip, mid, { delays: {}, fetchedAt: null });
    expect(['moving', 'dwelling']).toContain(p.state);
  });

  it('reads the train number from the SIRI journey ref', () => {
    expect(trainNumberFromJourneyRef('2026-11-30-27')).toBe('27');
    expect(trainNumberFromJourneyRef('nonsense')).toBe('');
  });
});

describe('delay from a GPS point', () => {
  const ride = groupRides(rows).get(164776799)!; // Ben Gurion -> Nahariya
  const at = (i: number, minutesAfterScheduled: number): VehicleLocationRow => ({
    recorded_at_time: new Date(Date.parse(ride[i].departure_time) + minutesAfterScheduled * 60_000).toISOString(),
    lat: ride[i].gtfs_stop__lat + 0.001, // ~110m away
    lon: ride[i].gtfs_stop__lon,
    velocity: 0,
    siri_ride__journey_ref: '2026-11-30-1',
    siri_ride__scheduled_start_time: ride[0].departure_time,
  });

  it('at a station, late', () => expect(delayFromLocation(at(5, 4), ride)).toBe(4));
  it('waiting at the origin early is not a negative delay', () => expect(delayFromLocation(at(0, -3), ride)).toBeNull());
  it('standing at the terminus after arrival is not a delay', () => expect(delayFromLocation(at(ride.length - 1, 10), ride)).toBeNull());
  it('between stations: unknown', () => {
    const p = { ...at(5, 4), lat: (ride[5].gtfs_stop__lat + ride[6].gtfs_stop__lat) / 2, lon: (ride[5].gtfs_stop__lon + ride[6].gtfs_stop__lon) / 2 };
    expect(delayFromLocation(p, ride)).toBeNull();
  });
});

describe('StrideSource with a fake API', () => {
  it('search + realtime: train number, delay and fetchedAt from the GPS time', async () => {
    const [trip0] = directTrips(rows, HAIFA, TLV, dayStart, dayEnd);
    const rideId = trip0.legs[0].ref!.rideId as number;
    const ride = groupRides(rows).get(rideId)!;
    const haifaIdx = ride.findIndex((s) => String(s.gtfs_stop__code) === HAIFA);
    const recorded = Date.parse(ride[haifaIdx].departure_time) + 3 * 60_000;
    const calls: string[] = [];
    const fake = async (url: string) => {
      calls.push(url);
      const path = new URL(url).pathname;
      if (path === '/gtfs_ride_stops/list' && url.includes('gtfs_ride_ids')) return ride;
      if (path === '/gtfs_ride_stops/list') return rows;
      if (path === '/siri_vehicle_locations/list')
        return [
          {
            recorded_at_time: new Date(recorded).toISOString(),
            lat: ride[haifaIdx].gtfs_stop__lat,
            lon: ride[haifaIdx].gtfs_stop__lon,
            velocity: 0,
            siri_ride__journey_ref: '2026-11-30-157',
            siri_ride__scheduled_start_time: ride[0].departure_time,
          },
        ];
      throw new Error(`unexpected ${url}`);
    };
    const src = new StrideSource('https://stride.test', fake);
    const trips = await src.searchTrips('חיפה מרכז', 'תל אביב מרכז', new Date(dayStart), 24 * 60);
    expect(trips.length).toBe(2);
    const trip = trips.find((t) => t.legs[0].ref!.rideId === rideId)!;
    const rt = await src.fetchRealtime(trip);
    expect(trip.legs[0].trainNumber).toBe('157');
    expect(rt.delays['157']).toBe(3);
    expect(rt.fetchedAt).toBe(recorded);
    expect(calls.every((u) => u.startsWith('https://stride.test/'))).toBe(true);
  });
});
