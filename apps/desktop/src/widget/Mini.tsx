import { estimatePosition, type EstimateOptions, type Realtime, type Trip } from '@rail/core';
import { stationName } from '@rail/data';
import { IconTrain } from './Icons';
import { useLang, useT } from './i18n';

const MIN = 60_000;

/**
 * The widget minimized: a small round train button that stays out of the way.
 * Shows the minutes to the next stop when a trip is followed. The ring around it drags the window;
 * a click on the button opens the full widget.
 */
export function Mini({
  trip,
  realtime,
  thresholds,
  now,
  onExpand,
}: {
  trip: Trip | null;
  realtime: Realtime;
  thresholds?: EstimateOptions;
  now: number;
  onExpand: () => void;
}) {
  const t = useT();
  const lang = useLang();
  let minutes: number | null = null;
  let tip = t.expand;
  let conf = 'live';
  if (trip) {
    const p = estimatePosition(trip, now, realtime, thresholds);
    conf = p.confidence === 'live' ? 'live' : p.confidence === 'estimated' ? 'est' : 'unc';
    if (p.state !== 'arrived') {
      const first = trip.legs[0];
      const target = p.state === 'before' ? first.stops[0].departure! + (realtime.delays[first.trainNumber] ?? 0) * MIN : p.nextEta;
      minutes = Math.max(0, Math.round((target - now) / MIN));
      const s = p.state === 'before' ? first.stops[0] : trip.legs[p.next.leg].stops[p.next.stop];
      const name = stationName(s.stationId, s.name, lang);
      tip = p.state === 'before' ? t.toDeparture(name) : t.toStop(name);
      tip = `${minutes} ${tip}`;
    } else {
      const last = trip.legs.at(-1)!.stops.at(-1)!;
      tip = t.arrivedAt(stationName(last.stationId, last.name, lang));
    }
  }
  return (
    <div className="mini drag" title={tip}>
      <button className={`bubble nodrag ${conf}`} onClick={onExpand} aria-label={`${t.expand}: ${tip}`}>
        {minutes != null ? (
          <>
            <span className="mins">{minutes}</span>
            <span className="unit-s">{t.min}</span>
          </>
        ) : (
          <IconTrain size={24} />
        )}
      </button>
    </div>
  );
}
