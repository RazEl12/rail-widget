import { compareRef, estimatePosition, type EstimateOptions, type Position, type Realtime, type StopRef, type Trip } from '@rail/core';

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const mins = (ms: number) => Math.max(0, Math.round(ms / 60_000));

function badge(p: Position): { text: string; cls: string } {
  if (p.confidence === 'live') return { text: 'חי', cls: 'live' };
  if (p.staleMinutes == null) return { text: 'לפי לוח זמנים', cls: 'est' };
  const ago = `עודכן לפני ${Math.round(p.staleMinutes)} דק׳`;
  if (p.confidence === 'estimated') return { text: `משוער · ${ago}`, cls: 'est' };
  return { text: `לא ודאי · ${ago}`, cls: 'unc' };
}

function stateLine(p: Position, nextName: string, now: number, departs: number): string {
  switch (p.state) {
    case 'before':
      return `יוצאת בעוד ${mins(departs - now)} דק׳`;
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

interface Row {
  ref: StopRef;
  name: string;
  time: number;
  isDest: boolean;
  transfer?: { train: string; dep: number };
}

/** One row per station; transfer stations appear once, with the next train's departure. */
function buildRows(trip: Trip, rt: Realtime): Row[] {
  const rows: Row[] = [];
  trip.legs.forEach((leg, l) => {
    const d = (rt.delays[leg.trainNumber] ?? 0) * 60_000;
    leg.stops.forEach((s, i) => {
      if (l > 0 && i === 0) return;
      const row: Row = { ref: { leg: l, stop: i }, name: s.name, time: (s.arrival ?? s.departure)! + d, isDest: false };
      const nextLeg = trip.legs[l + 1];
      if (i === leg.stops.length - 1 && nextLeg) {
        row.transfer = { train: nextLeg.trainNumber, dep: nextLeg.stops[0].departure! + (rt.delays[nextLeg.trainNumber] ?? 0) * 60_000 };
      }
      rows.push(row);
    });
  });
  rows[rows.length - 1].isDest = true;
  return rows;
}

export function Widget({
  trip,
  realtime,
  thresholds,
  now,
  onHide,
  onChange,
  onEnd,
}: {
  trip: Trip;
  realtime: Realtime;
  thresholds?: EstimateOptions;
  now: number;
  onHide: () => void;
  onChange: () => void;
  onEnd: () => void;
}) {
  const p = estimatePosition(trip, now, realtime, thresholds);
  const b = badge(p);
  const first = trip.legs[0].stops[0];
  const lastLeg = trip.legs[trip.legs.length - 1];
  const last = lastLeg.stops[lastLeg.stops.length - 1];
  const nextName = trip.legs[p.next.leg].stops[p.next.stop].name;
  const firstDelay = realtime.delays[trip.legs[0].trainNumber] ?? 0;
  const rows = buildRows(trip, realtime);
  // The first stop of a later leg is the transfer station, shown as the last row of the previous leg.
  const norm = (r: StopRef): StopRef => (r.leg > 0 && r.stop === 0 ? { leg: r.leg - 1, stop: trip.legs[r.leg - 1].stops.length - 1 } : r);
  const at = norm(p.at);
  const range = p.range && { from: norm(p.range.from), to: norm(p.range.to) };
  const inRange = (r: StopRef) => range != null && compareRef(r, range.from) >= 0 && compareRef(r, range.to) <= 0;
  const departs = first.departure! + firstDelay * 60_000;
  const dotCls = p.confidence === 'live' ? 'live' : p.confidence === 'estimated' ? 'est' : 'unc';

  return (
    <div className="card">
      <header className="drag">
        <strong>
          {first.name} ← {last.name}
          {trip.legs.length === 1 && /^\d+$/.test(trip.legs[0].trainNumber) && <span className="train-no"> · רכבת {trip.legs[0].trainNumber}</span>}
        </strong>
        <button className="nodrag x" onClick={onHide} aria-label="הסתר">
          ×
        </button>
      </header>
      <div className="sub">
        <span className={`badge ${b.cls}`}>{b.text}</span>
        {firstDelay > 0 && <span>עיכוב {firstDelay} דק׳</span>}
      </div>

      <ol className="stops">
        {rows.map((row) => {
          const ref = row.ref;
          const passed = compareRef(ref, at) <= 0;
          const segAfter = compareRef(ref, at) === 0 && p.state !== 'arrived';
          const cls = [passed ? 'done' : '', row.isDest ? 'dest' : '', inRange(ref) ? 'range' : ''].join(' ');
          return (
            <li key={`${ref.leg}-${ref.stop}`} className={cls}>
              <span className="name">
                {row.name}
                {row.transfer && (
                  <small className="xfer">
                    החלפה לרכבת {row.transfer.train} · {hhmm(row.transfer.dep)}
                  </small>
                )}
              </span>
              <span className="t">{hhmm(row.time)}</span>
              {segAfter && !p.range && <i className={`train ${dotCls}`} style={{ top: `calc(${p.segmentProgress * 100}% + 2px)` }} />}
            </li>
          );
        })}
      </ol>

      <footer>
        <span>{stateLine(p, nextName, now, departs)}</span>
        <span>
          יעד <b>{hhmm(p.destinationEta)}</b>
        </span>
      </footer>
      {p.range && <div className="warn">אין קליטה כבר זמן רב. הרכבת כנראה באזור המסומן.</div>}
      <div className="actions">
        <button className="link" onClick={onChange}>
          נסיעה אחרת
        </button>
        {p.state === 'arrived' && (
          <button className="link" onClick={onEnd}>
            סיום
          </button>
        )}
      </div>
    </div>
  );
}
