import { compareRef, estimatePosition, type Position, type Realtime, type StopRef, type Trip } from '@rail/core';

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const mins = (ms: number) => Math.max(0, Math.round(ms / 60_000));

function badge(p: Position): { text: string; cls: string } {
  if (p.confidence === 'live') return { text: 'חי', cls: 'live' };
  if (p.staleMinutes == null) return { text: 'לפי לוח זמנים', cls: 'est' };
  const ago = `עודכן לפני ${Math.round(p.staleMinutes)} דק׳`;
  if (p.confidence === 'estimated') return { text: `משוער · ${ago}`, cls: 'est' };
  return { text: `לא ודאי · ${ago}`, cls: 'unc' };
}

function stateLine(p: Position, nextName: string, now: number): string {
  switch (p.state) {
    case 'before':
      return `יוצאת בעוד ${mins(p.nextEta - now)} דק׳ לכיוון ${nextName}`;
    case 'dwelling':
      return `עומדת בתחנה · הבאה: ${nextName}`;
    case 'moving':
      return `התחנה הבאה: ${nextName} בעוד ~${mins(p.nextEta - now)} דק׳`;
    case 'transfer':
      return `החלפת רכבת · הבאה: ${nextName}`;
    case 'arrived':
      return 'הגעת ליעד';
  }
}

export function Widget({ trip, realtime, now, onHide }: { trip: Trip; realtime: Realtime; now: number; onHide: () => void }) {
  const p = estimatePosition(trip, now, realtime);
  const b = badge(p);
  const first = trip.legs[0].stops[0];
  const lastLeg = trip.legs[trip.legs.length - 1];
  const last = lastLeg.stops[lastLeg.stops.length - 1];
  const nextName = trip.legs[p.next.leg].stops[p.next.stop].name;
  const firstDelay = realtime.delays[trip.legs[0].trainNumber] ?? 0;
  const inRange = (r: StopRef) => p.range != null && compareRef(r, p.range.from) >= 0 && compareRef(r, p.range.to) <= 0;
  const dotCls = p.confidence === 'live' ? 'live' : p.confidence === 'estimated' ? 'est' : 'unc';

  return (
    <div className="card">
      <header className="drag">
        <strong>
          {first.name} ← {last.name}
        </strong>
        <button className="nodrag x" onClick={onHide} aria-label="הסתר">
          ×
        </button>
      </header>
      <div className="sub">
        <span className={`badge ${b.cls}`}>{b.text}</span>
        {firstDelay > 0 && <span>עיכוב {firstDelay} דק׳</span>}
      </div>

      {trip.legs.map((leg, l) => (
        <div key={l}>
          {l > 0 && <div className="xfer">החלפה לרכבת {leg.trainNumber}</div>}
          <ol className="stops">
            {leg.stops.map((s, i) => {
              // Skip the first stop of later legs: it is the transfer station shown above.
              if (l > 0 && i === 0) return null;
              const ref = { leg: l, stop: i };
              const passed = compareRef(ref, p.at) <= 0;
              const segAfter = compareRef(ref, p.at) === 0 && p.state !== 'arrived';
              const time = (s.arrival ?? s.departure)! + (realtime.delays[leg.trainNumber] ?? 0) * 60_000;
              const isLast = l === trip.legs.length - 1 && i === leg.stops.length - 1;
              const cls = [passed ? 'done' : '', isLast ? 'dest' : '', inRange(ref) ? 'range' : ''].join(' ');
              return (
                <li key={i} className={cls}>
                  <span className="name">{s.name}</span>
                  <span className="t">{hhmm(time)}</span>
                  {segAfter && !p.range && (
                    <i className={`train ${dotCls}`} style={{ top: `calc(${p.segmentProgress * 100}% + 2px)` }} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}

      <footer>
        <span>{stateLine(p, nextName, now)}</span>
        <span>
          יעד <b>{hhmm(p.destinationEta)}</b>
        </span>
      </footer>
      {p.range && <div className="warn">אין קליטה כבר זמן רב. הרכבת כנראה באזור המסומן.</div>}
    </div>
  );
}
