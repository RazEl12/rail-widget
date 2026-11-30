/**
 * Try the live data from the terminal:
 *   npm run cli -- "חיפה מרכז" "תל אביב מרכז"        (station names or GTFS stop codes)
 */
import { estimatePosition } from '@rail/core';
import { StrideSource } from './stride.js';

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.log('usage: npm run cli -- <from station> <to station>');
  process.exit(1);
}
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' });
const src = new StrideSource();
const now = Date.now();
// Include trains that already left in the last 90 minutes, so one may be on the way right now.
const trips = await src.searchTrips(from, to, new Date(now - 90 * 60_000), 180);
console.log(`${trips.length} direct trains\n`);
for (const light of trips.slice(0, 8)) {
  // Search returns origin + destination only; load the stations between, as the app does on click.
  const trip = await src.hydrate(light);
  const leg = trip.legs[0];
  const s = leg.stops;
  const rt = await src.fetchRealtime(trip);
  const p = estimatePosition(trip, now, rt, { liveForMinutes: 10, estimatedForMinutes: 25 });
  const delay = rt.delays[leg.trainNumber];
  const age = rt.fetchedAt ? `${Math.round((now - rt.fetchedAt) / 60_000)} min old` : 'no live data';
  console.log(
    `train ${leg.trainNumber.padEnd(6)} ${hhmm(s[0].departure!)} ${s[0].name} -> ${hhmm(s.at(-1)!.arrival!)} ${s.at(-1)!.name}  (${s.length - 2} stops between)\n` +
      `   ${p.state.padEnd(8)} ${p.confidence.padEnd(9)} delay ${delay ?? '-'} min, at ${s[p.at.stop].name}, next ${s[p.next.stop].name}, ETA ${hhmm(p.destinationEta)}  [${age}]`,
  );
}
