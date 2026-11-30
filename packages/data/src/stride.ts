import type { Leg, Realtime, Stop, Trip } from '@rail/core';
import type { StationInfo, TripSource } from './source.js';
import { STATIONS } from './stations.js';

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

/** A cold query once took 20.6s, so wait 30s, then try once more before giving up. */
const TIMEOUT_MS = 30_000;
const defaultFetch: Fetch = async (url) => {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`Stride ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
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

/** The part of a ride from stop index i to j, as a Leg. */
function legFromRide(rideId: number, stops: RideStopRow[], i: number, j: number): Leg {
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
  return { trainNumber: `ride:${rideId}`, stops: legStops, ref: { rideId, lineRef: stops[0].gtfs_route__line_ref } };
}

const tripId = (rideId: number, from: string, to: string) => `stride-${rideId}-${from}-${to}`;

/**
 * Fast search: from the stops at the origin and the stops at the destination only
 * (two small queries instead of every rail stop in the country). Rides that appear in both,
 * origin before destination, are the direct trains. The trips have just the two stops;
 * `hydrate` fills in the stations between when one is chosen. Same trains as directTrips.
 */
export function targetedTrips(originRows: RideStopRow[], destRows: RideStopRow[], from: string, to: string, start: number, end: number): Trip[] {
  const origin = new Map<number, RideStopRow>();
  for (const r of originRows) {
    // Filter here too: never rely on the server's filter alone.
    if (String(r.gtfs_stop__code) !== from || r.pickup_type === 1) continue;
    const dep = t(r.departure_time);
    if (dep < start || dep > end) continue;
    origin.set(r.gtfs_ride_id, r);
  }
  const trips: Trip[] = [];
  for (const d of destRows) {
    const o = origin.get(d.gtfs_ride_id);
    if (!o || String(d.gtfs_stop__code) !== to || d.drop_off_type === 1 || d.stop_sequence <= o.stop_sequence) continue;
    const leg: Leg = {
      ...legFromRide(d.gtfs_ride_id, [o, d], 0, 1),
      ref: { rideId: d.gtfs_ride_id, lineRef: o.gtfs_route__line_ref, between: d.stop_sequence - o.stop_sequence - 1 },
    };
    trips.push({ id: tripId(d.gtfs_ride_id, from, to), legs: [leg] });
  }
  return trips.sort((a, b) => a.legs[0].stops[0].departure! - b.legs[0].stops[0].departure!);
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
    const leg = legFromRide(rideId, stops, i, j);
    trips.push({ id: tripId(rideId, from, to), legs: [leg] });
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

/** Search results are reused for this long (the timetable does not change minute to minute). */
const SEARCH_CACHE_MS = 2 * MIN;

export class StrideSource implements TripSource {
  private live = new Map<string, LegLive>();
  private searches = new Map<string, { at: number; start: number; end: number; trips: Trip[] }>();
  /** Searches still running, so a second identical search waits for the first instead of asking again. */
  private inflight = new Map<string, Promise<Trip[]>>();

  constructor(
    private base = STRIDE_URL,
    private get: Fetch = defaultFetch,
    private clock: () => number = Date.now,
  ) {}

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

  /** The bundled station list: instant, no network. */
  async listStations(): Promise<StationInfo[]> {
    return STATIONS;
  }

  /**
   * Every rail station from the live timetable, to regenerate stations.ts.
   * Uses one morning (all stations have trains then); today first, then the next days (no trains on Saturday).
   */
  async fetchStations(): Promise<StationInfo[]> {
    for (let day = 0; day < 4; day++) {
      // 06:00-07:00 UTC is 08:00-10:00 in Israel. One hour already covers every station.
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + day);
      d.setUTCHours(6, 0, 0, 0);
      const rows = await this.window(d.getTime(), d.getTime() + 60 * MIN);
      if (rows.length > 0) return stationsFromRows(rows);
    }
    return [];
  }

  /** Rail stops at one station between two times. */
  private async stopsAt(code: string, from: number, to: number): Promise<RideStopRow[]> {
    return (await this.get(
      this.url('/gtfs_ride_stops/list', {
        gtfs_stop__code: code,
        gtfs_route__operator_refs: RAIL,
        gtfs_stop__date_from: jerusalemDay(from),
        gtfs_stop__date_to: jerusalemDay(to),
        arrival_time_from: iso(from),
        arrival_time_to: iso(to),
        limit: 1000,
      }),
    )) as RideStopRow[];
  }

  /**
   * Direct trains departing `from` between `when` and `when + windowMinutes`.
   * `from` / `to`: station codes (GTFS stop_code, e.g. 17038) or names.
   * Two small queries, one after the other (in parallel was slower in tests).
   */
  async searchTrips(from: string, to: string, when: Date, windowMinutes = 180): Promise<Trip[]> {
    const f = resolveStation(STATIONS, from);
    const d = resolveStation(STATIONS, to);
    const start = when.getTime();
    const end = start + windowMinutes * MIN;
    // Same route searched moments ago (e.g. prefetched at startup, or picker reopened): reuse it.
    const key = `${f}>${d}`;
    const hit = this.searches.get(key);
    if (hit && this.clock() - hit.at < SEARCH_CACHE_MS && Math.abs(hit.start - start) < SEARCH_CACHE_MS && hit.end >= end - SEARCH_CACHE_MS) {
      return hit.trips.filter((t) => {
        const dep = t.legs[0].stops[0].departure!;
        return dep >= start && dep <= end;
      });
    }
    const running = this.inflight.get(key);
    if (running) return running;
    const search = (async () => {
      const originRows = await this.stopsAt(f, start - 5 * MIN, end);
      // Trains leaving near the end of the window may arrive up to ~4 hours later.
      const destRows = originRows.length ? await this.stopsAt(d, start, end + 4 * 60 * MIN) : [];
      const trips = targetedTrips(originRows, destRows, f, d, start, end);
      this.searches.set(key, { at: this.clock(), start, end, trips });
      return trips;
    })();
    this.inflight.set(key, search);
    try {
      return await search;
    } finally {
      this.inflight.delete(key);
    }
  }

  /** The whole ride's timetable, cached (also used to match live GPS data). */
  private async rideRows(rideId: number, around: number): Promise<RideStopRow[]> {
    const cached = this.live.get(String(rideId));
    if (cached) return cached.ride;
    const rows = (await this.get(
      this.url('/gtfs_ride_stops/list', {
        gtfs_ride_ids: rideId,
        arrival_time_from: iso(around - 6 * 60 * MIN),
        arrival_time_to: iso(around + 6 * 60 * MIN),
        limit: 200,
      }),
    )) as RideStopRow[];
    const ride = groupRides(rows).get(rideId) ?? [];
    if (ride.length) this.live.set(String(rideId), { ride, delay: 0 });
    return ride;
  }

  /**
   * Fill in the stations between origin and destination of a trip from searchTrips.
   * Keeps the trip id. If it fails (offline), returns the trip as it was.
   */
  async hydrate(trip: Trip): Promise<Trip> {
    try {
      const legs = await Promise.all(
        trip.legs.map(async (leg) => {
          const rideId = Number(leg.ref?.rideId);
          if (!rideId || leg.stops.length > 2) return leg;
          const ride = await this.rideRows(rideId, leg.stops[0].departure!);
          const from = leg.stops[0].stationId;
          const to = leg.stops.at(-1)!.stationId;
          const i = ride.findIndex((s) => String(s.gtfs_stop__code) === from);
          const j = ride.findIndex((s, k) => k > i && String(s.gtfs_stop__code) === to);
          if (i < 0 || j < 0) return leg;
          return { ...legFromRide(rideId, ride, i, j), trainNumber: leg.trainNumber, ref: { ...leg.ref } };
        }),
      );
      return { ...trip, legs };
    } catch {
      return trip;
    }
  }

  async fetchRealtime(trip: Trip): Promise<Realtime> {
    const delays: Record<string, number> = {};
    let newest: number | null = null;
    for (const leg of trip.legs) {
      const rideId = leg.ref?.rideId;
      const lineRef = leg.ref?.lineRef;
      if (rideId == null || lineRef == null) continue;
      const key = String(rideId);

      // The whole ride's timetable (its first stop is needed to match the SIRI ride).
      await this.rideRows(Number(rideId), leg.stops[0].departure!);
      const state = this.live.get(key);
      if (!state) continue;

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
