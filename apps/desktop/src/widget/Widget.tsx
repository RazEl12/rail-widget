import { useState } from 'react';
import { compareRef, estimatePosition, type EstimateOptions, type Position, type Realtime, type StopRef, type Trip } from '@rail/core';

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const mins = (ms: number) => Math.max(0, Math.round(ms / 60_000));

function badge(p: Position): { text: string; cls: string } {
  if (p.staleMinutes == null) return { text: 'לפי לוח זמנים', cls: 'est' };
  const ago = p.staleMinutes < 1 ? 'מיקום עדכני' : `מיקום מלפני ${Math.round(p.staleMinutes)} דק׳`;
  if (p.confidence === 'live') return { text: ago, cls: 'live' };
  if (p.confidence === 'estimated') return { text: `משוער · ${ago}`, cls: 'est' };
  return { text: `לא ודאי · ${ago}`, cls: 'unc' };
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

/** Where the train is, in words. */
function whereNow(p: Position, name: (r: StopRef) => string, now: number, departs: number): string {
  if (p.range) return `כנראה בין ${name(p.range.from)} ל${name(p.range.to)}`;
  switch (p.state) {
    case 'before':
      return departs > now ? `ב${name(p.at)} · יוצאת בעוד ${mins(departs - now)} דק׳` : `ב${name(p.at)} · אמורה לצאת`;
    case 'dwelling':
      return `עומדת ב${name(p.at)}`;
    case 'moving':
      return `בין ${name(p.at)} ל${name(p.next)}`;
    case 'transfer':
      return `החלפת רכבת ב${name(p.at)}`;
    case 'arrived':
      return `הגעת ל${name(p.at)}`;
  }
}

export function Widget({
  trip,
  realtime,
  thresholds,
  now,
  onHide,
  onChange,
  onEnd,
  onQuit,
  checkedAt,
}: {
  trip: Trip;
  realtime: Realtime;
  thresholds?: EstimateOptions;
  now: number;
  onHide: () => void;
  onChange: () => void;
  onEnd: () => void;
  onQuit: () => void;
  checkedAt?: number | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const p = estimatePosition(trip, now, realtime, thresholds);
  const b = badge(p);
  const stop = (r: StopRef) => trip.legs[r.leg].stops[r.stop];
  const name = (r: StopRef) => stop(r).name;
  const first = trip.legs[0].stops[0];
  const lastLeg = trip.legs[trip.legs.length - 1];
  const last = lastLeg.stops[lastLeg.stops.length - 1];
  const firstDelay = realtime.delays[trip.legs[0].trainNumber] ?? 0;
  const departs = first.departure! + firstDelay * 60_000;
  const dotCls = p.confidence === 'live' ? 'live' : p.confidence === 'estimated' ? 'est' : 'unc';

  // Delay of the train we are on (or about to board).
  const curTrain = trip.legs[p.next.leg].trainNumber;
  const delay = curTrain in realtime.delays ? realtime.delays[curTrain] : null;
  const destDelay = lastLeg.trainNumber in realtime.delays ? realtime.delays[lastLeg.trainNumber] : 0;
  const nextIsDest = p.next.leg === trip.legs.length - 1 && p.next.stop === lastLeg.stops.length - 1;
  const nextSched = stop(p.next).arrival ?? stop(p.next).departure!;
  // A change of train still ahead of us.
  const xferLeg = trip.legs.findIndex((_, l) => l > 0 && l > p.at.leg);
  const xfer = xferLeg > 0 ? { at: trip.legs[xferLeg].stops[0], train: trip.legs[xferLeg].trainNumber } : null;
  const xferDep = xfer ? xfer.at.departure! + (realtime.delays[xfer.train] ?? 0) * 60_000 : 0;

  const rows = buildRows(trip, realtime);
  // The first stop of a later leg is the transfer station, shown as the last row of the previous leg.
  const norm = (r: StopRef): StopRef => (r.leg > 0 && r.stop === 0 ? { leg: r.leg - 1, stop: trip.legs[r.leg - 1].stops.length - 1 } : r);
  const at = norm(p.at);
  const range = p.range && { from: norm(p.range.from), to: norm(p.range.to) };
  const inRange = (r: StopRef) => range != null && compareRef(r, range.from) >= 0 && compareRef(r, range.to) <= 0;

  return (
    <div className="card compact">
      <header className="drag">
        <strong className="route">
          {first.name} ← {last.name}
        </strong>
        <button className="nodrag x" onClick={onHide} aria-label="הסתר">
          ×
        </button>
      </header>

      <div className="status">
        <span className={`dot ${dotCls}`} />
        <span className="where">{whereNow(p, name, now, departs)}</span>
      </div>

      <div className="bar" aria-hidden>
        <div className={`fill ${dotCls}`} style={{ width: `${p.tripProgress * 100}%` }} />
      </div>

      <div className="meta-row">
        {delay == null ? (
          <span className="delay none">אין נתון עיכוב</span>
        ) : delay > 0 ? (
          <span className="delay late">עיכוב {delay} דק׳</span>
        ) : (
          <span className="delay ok">בזמן</span>
        )}
        <span className={`age ${b.cls}`}>{b.text}</span>
        {/^\d+$/.test(curTrain) && <span className="age">רכבת {curTrain}</span>}
        {checkedAt != null && now - checkedAt > 3 * 60_000 && (
          <span className="age unc" title="השרת לא ענה בדקות האחרונות">נבדק לפני {mins(now - checkedAt)} דק׳</span>
        )}
      </div>

      <dl className="times-grid">
        {p.state !== 'arrived' && !nextIsDest && (
          <>
            <dt>הבאה</dt>
            <dd className="st">{stop(p.next).name}</dd>
            <dd className="tm">
              {delay ? <s>{hhmm(nextSched)}</s> : null}
              <b>{hhmm(p.nextEta)}</b>
              <small>{mins(p.nextEta - now)} דק׳</small>
            </dd>
          </>
        )}
        {xfer && p.state !== 'transfer' && (
          <>
            <dt>החלפה</dt>
            <dd className="st">{xfer.at.name}</dd>
            <dd className="tm">
              <b>{hhmm(xferDep)}</b>
              <small>רכבת {xfer.train}</small>
            </dd>
          </>
        )}
        <dt>יעד</dt>
        <dd className="st dest">{last.name}</dd>
        <dd className="tm">
          {destDelay ? <s>{hhmm(last.arrival!)}</s> : null}
          <b>{hhmm(p.destinationEta)}</b>
          {p.state !== 'arrived' && <small>{mins(p.destinationEta - now)} דק׳</small>}
        </dd>
      </dl>

      {expanded && (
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
      )}

      <div className="actions">
        <button className="link" onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'הסתר תחנות' : 'כל התחנות'}
        </button>
        <button className="link" onClick={onChange}>
          נסיעה אחרת
        </button>
        {p.state === 'arrived' && (
          <button className="link" onClick={onEnd}>
            סיום
          </button>
        )}
        <button className="link quit" onClick={onQuit}>
          יציאה
        </button>
      </div>
    </div>
  );
}
