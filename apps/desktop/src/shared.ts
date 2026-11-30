import type { EstimateOptions, Realtime, Trip } from '@rail/core';
import type { StationInfo } from '@rail/data';

/** What the main process sends to the widget. */
export interface WidgetState {
  trip: Trip | null;
  realtime: Realtime;
  /** Confidence thresholds for this data source (its data may always be a few minutes old). */
  thresholds?: EstimateOptions;
}

/** Everything the UI needs from the backend: Electron main (via preload) or the browser demo. */
export interface RailBackend {
  onState(cb: (s: WidgetState) => void): void;
  requestState(): void;
  stations(): Promise<StationInfo[]>;
  /** Trains between two station codes, from an hour ago (to catch the one you are on) to 4 hours ahead. */
  search(from: string, to: string): Promise<Trip[]>;
  selectTrip(trip: Trip): Promise<void>;
  clearTrip(): Promise<void>;
  hide(): void;
  /** Tell the main process how tall the card is, so the window fits it. */
  resize(height: number): void;
}

declare global {
  interface Window {
    rail?: RailBackend;
  }
}
