import type { Realtime, Trip } from '@rail/core';

/** Anything that can find trips and report delays: the rail API, GTFS files, or a fixture. */
export interface TripSource {
  /** Trips from `from` to `to` departing around `when`. */
  searchTrips(from: string, to: string, when: Date): Promise<Trip[]>;
  /** Current delays for the trains of a trip. Throws when offline. */
  fetchRealtime(trip: Trip): Promise<Realtime>;
}
