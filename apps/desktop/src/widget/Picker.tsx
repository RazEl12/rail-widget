import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Trip } from '@rail/core';
import type { StationInfo } from '@rail/data';
import type { Prefs, RailBackend, Route } from '../shared';
import { IconClose, IconStar, IconSwap } from './Icons';

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const norm = (s: string) => s.replace(/[\s'"״׳\-/]/g, '');

/** Stations matching what was typed. "תל אביב" -> all four Tel Aviv stations. */
export function matchStations(stations: StationInfo[], text: string): StationInfo[] {
  const n = norm(text);
  if (!n) return [];
  const hit = (s: StationInfo) => norm(s.name).includes(n) || (s.city != null && norm(s.city).includes(n));
  const starts = (s: StationInfo) => norm(s.name).startsWith(n) || (s.city != null && norm(s.city).startsWith(n));
  return stations.filter(hit).sort((a, b) => Number(starts(b)) - Number(starts(a)) || a.name.localeCompare(b.name, 'he'));
}

function StationInput({
  label,
  stations,
  value,
  onChange,
  autoFocus,
  extra,
}: {
  extra?: ReactNode;
  label: string;
  stations: StationInfo[];
  value: StationInfo | null;
  onChange: (s: StationInfo | null) => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = useMemo(() => matchStations(stations, text).slice(0, 8), [stations, text]);
  // True when the value was cleared by our own typing: keep the typed text then.
  const clearedByTyping = useRef(false);
  // Closing on blur waits a moment so a click on a suggestion still lands; cancel it if focus comes back.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (value == null && clearedByTyping.current) {
      clearedByTyping.current = false;
      return;
    }
    // Set from outside (e.g. "swap direction"): show it, or empty the field.
    setText(value?.name ?? '');
  }, [value]);

  const choose = (s: StationInfo) => {
    onChange(s);
    setText(s.name);
    setOpen(false);
  };

  return (
    <div className="field">
      <div className="label-row">
        <label>{label}</label>
        {extra}
      </div>
      <input
        value={text}
        autoFocus={autoFocus}
        placeholder="הקלד שם תחנה"
        onChange={(e) => {
          if (closeTimer.current) clearTimeout(closeTimer.current);
          setText(e.target.value);
          setOpen(true);
          setActive(0);
          if (value) {
            clearedByTyping.current = true;
            onChange(null);
          }
        }}
        onFocus={() => {
          if (closeTimer.current) clearTimeout(closeTimer.current);
          setOpen(true);
        }}
        onBlur={() => {
          closeTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, matches.length - 1));
          else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
          else if (e.key === 'Enter' && matches[active]) choose(matches[active]);
        }}
      />
      {open && !value && matches.length > 0 && (
        <ul className="suggest">
          {matches.map((s, i) => (
            <li key={s.code} className={i === active ? 'active' : ''} onMouseDown={() => choose(s)}>
              {s.name}
              {s.city && !s.name.includes(s.city) && <span className="city"> · {s.city}</span>}
            </li>
          ))}
        </ul>
      )}
      {open && !value && text && matches.length === 0 && stations.length > 0 && <div className="hint">אין תחנה בשם הזה</div>}
    </div>
  );
}

export function Picker({
  backend,
  onSelect,
  onCancel,
}: {
  backend: RailBackend;
  onSelect: (trip: Trip) => void;
  onCancel?: () => void;
}) {
  const [stations, setStations] = useState<StationInfo[]>([]);
  const [from, setFrom] = useState<StationInfo | null>(null);
  const [to, setTo] = useState<StationInfo | null>(null);
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [busy, setBusy] = useState<'stations' | 'search' | null>('stations');
  const [error, setError] = useState('');
  const [prefs, setPrefs] = useState<Prefs>({ favorites: [] });
  const searchId = useRef(0);
  const byCode = (code: string) => stations.find((s) => s.code === code) ?? null;
  const short = (code: string) => byCode(code)?.name ?? code;
  const setRoute = (r: Route) => {
    setFrom(byCode(r.from));
    setTo(byCode(r.to));
  };

  useEffect(() => {
    // Stations are bundled, so this is instant; the last route is prefilled and its search starts at once.
    Promise.all([backend.stations(), backend.prefs()])
      .then(([st, p]) => {
        setStations(st);
        setPrefs(p);
        if (p.lastRoute) {
          setFrom(st.find((s) => s.code === p.lastRoute!.from) ?? null);
          setTo(st.find((s) => s.code === p.lastRoute!.to) ?? null);
        }
      })
      .catch(() => setError('לא הצלחתי לטעון את רשימת התחנות.'))
      .finally(() => setBusy(null));
  }, [backend]);

  // Search as soon as both stations are chosen.
  useEffect(() => {
    setTrips(null);
    setError('');
    if (!from || !to) return;
    if (from.code === to.code) return setError('תחנת המוצא והיעד זהות');
    const id = ++searchId.current;
    setBusy('search');
    void backend.saveLastRoute({ from: from.code, to: to.code });
    backend
      .search(from.code, to.code)
      .then((t) => id === searchId.current && setTrips(t))
      .catch(() => id === searchId.current && setError('החיפוש נכשל. נסה שוב.'))
      .finally(() => id === searchId.current && setBusy(null));
  }, [backend, from, to]);

  const now = Date.now();
  const isFav = !!from && !!to && prefs.favorites.some((f) => f.from === from.code && f.to === to.code);
  return (
    <div className="card picker">
      <header className="drag">
        <strong>לאן נוסעים?</strong>
        <span className="nodrag tools">
          {onCancel && (
            <button className="text" onClick={onCancel}>
              ביטול
            </button>
          )}
          <button className="text quiet" onClick={() => backend.quit()} title="סגור את האפליקציה">
            יציאה
          </button>
          <button className="icon" onClick={() => backend.hide()} title="הסתר (נשאר בשורת התפריטים)">
            <IconClose />
          </button>
        </span>
      </header>

      {prefs.favorites.length > 0 && busy !== 'stations' && (
        <div className="favs nodrag" aria-label="מועדפים">
          {prefs.favorites.map((f) => (
            <button
              key={`${f.from}-${f.to}`}
              className={`fav${from?.code === f.from && to?.code === f.to ? ' on' : ''}`}
              onClick={() => setRoute(f)}
            >
              <IconStar size={12} filled />
              {short(f.from)} ← {short(f.to)}
            </button>
          ))}
        </div>
      )}

      {busy === 'stations' ? (
        <div className="hint">טוען תחנות…</div>
      ) : (
        <div className="fields nodrag">
          <StationInput label="מוצא" stations={stations} value={from} onChange={setFrom} autoFocus />
          <StationInput
            label="יעד"
            stations={stations}
            value={to}
            onChange={setTo}
            extra={
              <button
                className="text quiet"
                aria-label="החלף כיוון"
                title="החלף כיוון"
                disabled={!from && !to}
                onClick={() => {
                  setFrom(to);
                  setTo(from);
                }}
              >
                <IconSwap size={14} />
                החלף כיוון
              </button>
            }
          />
        </div>
      )}

      {from && to && from.code !== to.code && (
        <div className="fav-row nodrag">
          <button
            className={`text fav-toggle${isFav ? ' on' : ''}`}
            onClick={() => backend.toggleFavorite({ from: from.code, to: to.code }).then(setPrefs)}
          >
            <IconStar size={13} filled={isFav} />
            {isFav ? 'שמור במועדפים' : 'שמור מסלול'}
          </button>
        </div>
      )}

      {error && <div className="err">{error}</div>}
      {busy === 'search' && from && <div className="hint loading">מחפש רכבות מ{from.name}…</div>}
      {!from && !to && busy === null && !error && <div className="hint">מקלידים שם תחנה או עיר, ובוחרים מהרשימה.</div>}

      {trips && trips.length === 0 && <div className="hint">אין רכבות ישירות בשעות הקרובות.</div>}
      {trips && trips.length > 0 && (
        <ul className="trips nodrag">
          {trips.map((t) => {
            const s = t.legs[0].stops;
            const dep = s[0].departure!;
            const arr = t.legs.at(-1)!.stops.at(-1)!.arrival!;
            const onWay = dep <= now;
            const between = Number(t.legs[0].ref?.between ?? s.length - 2);
            return (
              <li key={t.id}>
                <button onClick={() => onSelect(t)}>
                  <span className="dep">{hhmm(dep)}</span>
                  <span className="info">
                    <span className="arr">הגעה {hhmm(arr)}</span>
                    <span className="meta">
                      {Math.round((arr - dep) / 60_000)} דק׳, {between === 0 ? 'ישיר' : `${between} תחנות בדרך`}
                    </span>
                  </span>
                  {onWay && <span className="onway">בדרך</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
