import type { Position, Realtime, StopRef, Trip } from './types.js';

const MIN = 60_000;

export type ActionKind = 'board' | 'change' | 'nextTrain' | 'getOff' | 'arrived';

export interface NextAction {
  /** What the passenger has to do next. */
  kind: ActionKind;
  /** Where: the station to board at, change at, or get off at. */
  at: StopRef;
  /** When (epoch ms, delay included). */
  time: number;
}

/**
 * The passenger's next action, not just the next stop: board the first train, get off to change trains,
 * board the next train after a change, or get off at the destination.
 */
export function nextAction(trip: Trip, p: Position, realtime: Realtime): NextAction {
  const delay = (l: number) => (realtime.delays[trip.legs[l].trainNumber] ?? 0) * MIN;
  const lastLeg = trip.legs.length - 1;
  const end = (l: number): StopRef => ({ leg: l, stop: trip.legs[l].stops.length - 1 });
  switch (p.state) {
    case 'arrived':
      return { kind: 'arrived', at: end(lastLeg), time: p.destinationEta };
    case 'before':
      return { kind: 'board', at: { leg: 0, stop: 0 }, time: trip.legs[0].stops[0].departure! + delay(0) };
    case 'transfer': {
      const l = p.next.leg;
      return { kind: 'nextTrain', at: { leg: l, stop: 0 }, time: trip.legs[l].stops[0].departure! + delay(l) };
    }
    default: {
      // On a train (moving or standing at a station): get off at the end of this leg.
      const l = p.at.leg;
      if (l < lastLeg) return { kind: 'change', at: end(l), time: trip.legs[l].stops.at(-1)!.arrival! + delay(l) };
      return { kind: 'getOff', at: end(lastLeg), time: p.destinationEta };
    }
  }
}
