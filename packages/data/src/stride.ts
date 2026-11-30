import type { Leg, Realtime, Stop, Trip } from '@rail/core';
import type { StationInfo, TripSource } from './source.js';

/**
 * Open Bus Stride API (Hasadna): public, no key. Mirrors the Ministry of Transport
 * GTFS timetable and SIRI real-time feed, including Israel Railways (operator 2).
 * Docs: https://open-bus-stride-api.hasadna.org.il/docs
 *
 * Nothing is stored: every search and every real-time update is a live query.
 * Real-time data is GPS positions about 5-8 minutes old. Delay is estimated by
 * comparing the GPS time at a station with that station's scheduled time.
 */
export const STRIDE_URL = 'https://open-bus-stride-api.hasadna.org.il';
const RAIL = 2;
const MIN = 60_000;
/** A train within this distance of a station is "at" it. */
const AT_STATION_M = 500;

export interface RideStopRow {
  gtfs_ride_id: number;
  arrival_time: string;
  departure_time: string;
  stop_sequence: number;
  pickup_type: number | null;
  drop_off_type: number | null;
  gtfs_stop__code: number;
  gtfs_stop__name: string;
  gtfs_stop__lat: number;
  gtfs_stop__lon: number;
  gtfs_route__line_ref: number;
}

export interface VehicleLocationRow {
  recorded_at_time: string;
  lat: number;
  lon: number;
  velocity: number | null;
  siri_ride__journey_ref: string;
  siri_ride__scheduled_start_time: string;
}

type Fetch = (url: string) => Promise<unknown>;

const defaultFetch: Fetch = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`Stride ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
};

const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const t = (s: string) => Date.parse(s);
const cleanName = (s: string) => s.replace(/''/g, '״').trim();
const jerusalemDay = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(ms);

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const k = Math.PI / 180;
  const x = (lon2 - lon1) * k * Math.cos(((lat1 + lat2) / 2) * k);
  const y = (lat2 - lat1) * k;
  return 6371000 * Math.hypot(x, y);
}

/** Group rows by ride, each ride's stops in order. */
export function groupRides(rows: RideStopRow[]): Map<number, RideStopRow[]> {
  const rides = new Map<number, RideStopRow[]>();
  for (const r of rows) {
    const list = rides.get(r.gtfs_ride_id) ?? [];
    list.push(r);
    rides.set(r.gtfs_ride_id, list);
  }
  for (const list of rides.values()) list.sort((a, b) => a.stop_sequence - b.stop_sequence);
  return rides;
}

/** Stations whose GTFS name does not include their city, so typing the city still finds them. */
const CITY_BY_CODE: Record<string, string> = {
  '17046': 'תל אביב', // השלום
  '17018': 'חיפה', // בת גלים
  '17020': 'חיפה', // חוף הכרמל
  '17008': 'חיפה', // מרכזית המפרץ/קו החוף
  '17123': 'חיפה', // מרכזית המפרץ
  '17010': 'חיפה', // חוצות המפרץ
  '17102': 'ראשון לציון', // רשל״צ משה דיין
  '17098': 'ראשון לציון', // ראשונים
};

export function stationsFromRows(rows: RideStopRow[]): StationInfo[] {
  const m = new Map<string, string>();
  for (const r of rows) m.set(String(r.gtfs_stop__code), cleanName(r.gtfs_stop__name));
  return [...m]
    .map(([code, name]) => ({ code, name, ...(CITY_BY_CODE[code] ? { city: CITY_BY_CODE[code] } : {}) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'he'));
}

/** Station code from a code or (part of) a name. */
export function resolveStation(stations: StationInfo[], q: string): string {
  if (stations.some((s) => s.code === q)) return q;
  const norm = (s: string) => s.replace(/[\s'"״׳\-/]/g, '');
  const n = norm(q);
  const hit = stations.find((s) => norm(s.name) === n) ?? stations.filter((s) => norm(s.name).includes(n)).sort((a, b) => a.name.length - b.name.length)[0];
  if (!hit) throw new Error(`Station not found: ${q}`);
  return hit.code;
}

/** Build direct trips from ride rows: rides that stop at `from` and later at `to`, departing in [start, end]. */
export function directTrips(rows: RideStopRow[], from: string, to: string, start: number, end: number): Trip[] {
  const trips: Trip[] = [];
  for (const [rideId, stops] of groupRides(rows)) {
    const i = stops.findIndex((s) => String(s.gtfs_stop__code) === from && s.pickup_type !== 1);
    if (i < 0) continue;
    const dep = t(stops[i].departure_time);
    if (dep < start || dep > end) continue;
    const j = stops.findIndex((s, k) => k > i && String(s.gtfs_stop__code) === to && s.drop_off_type !== 1);
    if (j < 0) continue;
    const legStops: Stop[] = [];
    for (let k = i; k <= j; k++) {
      const s = stops[k];
      // Skip stations the train passes without stopping.
      if (k !== i && k !== j && s.pickup_type === 1 && s.drop_off_type === 1) continue;
      legStops.push({
        stationId: String(s.gtfs_stop__code),
        name: cleanName(s.gtfs_stop__name),
        arrival: k === i ? null : t(s.arrival_time),
        departure: k === j ? null : t(s.departure_time),
        lat: s.gtfs_stop__lat,
        lon: s.gtfs_stop__lon,
      });
    }
    const leg: Leg = { trainNumber: `ride:${rideId}`, stops: legStops, ref: { rideId, lineRef: stops[0].gtfs_route__line_ref } };
    trips.push({ id: `stride-${rideId}-${from}-${to}`, legs: [leg] });
  }
  return trips.sort((a, b) => a.legs[0].stops[0].departure! - b.legs[0].stops[0].departure!);
}

/**
 * Delay in minutes from one GPS point, using the full ride's timetable.
 * Only when the train is at a station; null otherwise (between stations, waiting at origin, arrived).
 */
export function delayFromLocation(loc: VehicleLocationRow, ride: RideStopRow[]): number | null {
  let best = 0;
  let bestD = Infinity;
  ride.forEach((s, i) => {
    const d = distanceM(loc.lat, loc.lon, s.gtfs_stop__lat, s.gtfs_stop__lon);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  if (bestD > AT_STATION_M) return null;
  const delay = Math.round((t(loc.recorded_at_time) - t(ride[best].departure_time)) / MIN);
  if (best === 0 && delay < 0) return null; // waiting at the origin before departure
  if (best === ride.length - 1 && delay > 0) return null; // standing at the terminus after arrival
  return delay;
}

/** Train number from the SIRI journey ref "YYYY-MM-DD-<train>". */
export function trainNumberFromJourneyRef(ref: string): string {
  const m = /^\d{4}-\d{2}-\d{2}-(\d+)$/.exec(ref);
  return m ? m[1] : '';
}

interface LegLive {
  ride: RideStopRow[];
  delay: number;
}

export class StrideSource implements TripSource {
  private live = new Map<string, LegLive>();
  private lastStations: StationInfo[] = [];

  constructor(private base = STRIDE_URL, private get: Fetch = defaultFetch) {}

  private url(path: string, params: Record<string, string | number>) {
    const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
    return `${this.base}${path}?${q}`;
  }

  /** All rail stops between two times (one request, about 1MB for 3 hours). */
  private async window(from: number, to: number): Promise<RideStopRow[]> {
    const day = jerusalemDay(from);
    return (await this.get(
      this.url('/gtfs_ride_stops/list', {
        gtfs_route__operator_refs: RAIL,
        gtfs_stop__date_from: day,
        gtfs_stop__date_to: jerusalemDay(to),
        arrival_time_from: iso(from),
        arrival_time_to: iso(to),
        limit: 5000,
      }),
    )) as RideStopRow[];
  }

  /**
   * Every rail station, from one morning of timetable (all stations have trains then).
   * Tries today first, then the next days (no trains on Saturday).
   */
  async listStations(): Promise<StationInfo[]> {
    for (let day = 0; day < 4; day++) {
      // 06:00-09:00 UTC is 08:00-12:00 in Israel.
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + day);
      d.setUTCHours(6, 0, 0, 0);
      const rows = await this.window(d.getTime(), d.getTime() + 3 * 60 * MIN);
      if (rows.length > 0) {
        this.lastStations = stationsFromRows(rows);
        return this.lastStations;
      }
    }
    return [];
  }

  /** `from` / `to`: station codes (GTFS stop_code, e.g. 17038) or names. Direct trains only, for now. */
  async searchTrips(from: string, to: string, when: Date, windowMinutes = 180): Promise<Trip[]> {
    const start = when.getTime();
    const end = start + windowMinutes * MIN;
    // Look 4 more hours ahead so trains leaving near the end of the window still reach the destination.
    const rows = await this.window(start - 5 * MIN, end + 4 * 60 * MIN);
    this.lastStations = stationsFromRows(rows);
    const f = resolveStation(this.lastStations, from);
    const d = resolveStation(this.lastStations, to);
    return directTrips(rows, f, d, start, end);
  }

  async fetchRealtime(trip: Trip): Promise<Realtime> {
    const delays: Record<string, number> = {};
    let newest: number | null = null;
    for (const leg of trip.legs) {
      const rideId = leg.ref?.rideId;
      const lineRef = leg.ref?.lineRef;
      if (rideId == null || lineRef == null) continue;
      const key = String(rideId);

      // The whole ride's timetable, once (its first stop is needed to match the SIRI ride).
      let state = this.live.get(key);
      if (!state) {
        const first = leg.stops[0].departure!;
        const rows = (await this.get(
          this.url('/gtfs_ride_stops/list', {
            gtfs_ride_ids: rideId,
            arrival_time_from: iso(first - 6 * 60 * MIN),
            arrival_time_to: iso(first + 6 * 60 * MIN),
            limit: 200,
          }),
        )) as RideStopRow[];
        state = { ride: groupRides(rows).get(Number(rideId)) ?? [], delay: 0 };
        this.live.set(key, state);
      }
      if (state.ride.length === 0) continue;

      const rideStart = t(state.ride[0].departure_time);
      const locs = (await this.get(
        this.url('/siri_vehicle_locations/list', {
          siri_routes__operator_ref: RAIL,
          siri_routes__line_ref: lineRef,
          siri_rides__scheduled_start_time_from: iso(rideStart - 2 * MIN),
          siri_rides__scheduled_start_time_to: iso(rideStart + 2 * MIN),
          recorded_at_time_from: iso(Date.now() - 30 * MIN),
          order_by: 'recorded_at_time desc',
          limit: 1,
        }),
      )) as VehicleLocationRow[];
      const loc = locs[0];
      if (!loc) continue;

      if (leg.trainNumber === `ride:${rideId}`) leg.trainNumber = trainNumberFromJourneyRef(loc.siri_ride__journey_ref) || leg.trainNumber;
      const d = delayFromLocation(loc, state.ride);
      if (d != null) state.delay = d; // between stations: keep the last known delay
      delays[leg.trainNumber] = state.delay;
      const rec = t(loc.recorded_at_time);
      newest = newest == null ? rec : Math.max(newest, rec);
    }
    // fetchedAt = when the GPS point was recorded, not when we asked: the data is minutes old.
    return { delays, fetchedAt: newest };
  }
}
