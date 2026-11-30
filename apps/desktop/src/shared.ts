import type { EstimateOptions, Realtime, Trip } from '@rail/core';

/** What the main process sends to the widget. */
export interface WidgetState {
  trip: Trip | null;
  realtime: Realtime;
  /** Confidence thresholds for this data source (its data may always be a few minutes old). */
  thresholds?: EstimateOptions;
}

/** API exposed to the widget by preload.ts as `window.rail`. */
export interface RailBridge {
  onState(cb: (s: WidgetState) => void): void;
  requestState(): void;
  hide(): void;
  /** Tell the main process how tall the card is, so the window fits it. */
  resize(height: number): void;
}

declare global {
  interface Window {
    rail?: RailBridge;
  }
}
