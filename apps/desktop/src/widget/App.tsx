import { useEffect, useLayoutEffect, useState } from 'react';
import { FixtureSource } from '@rail/data';
import type { WidgetState } from '../shared';
import { Widget } from './Widget';

/**
 * In Electron the state comes from the main process (window.rail).
 * In a plain browser (npm run demo) we use sample data so the widget can be developed without Electron.
 * Browser demo URL options: ?ago=40 (minutes since departure), ?stale=20 (minutes since last update), ?transfer (trip with a change of train).
 */
export function App() {
  const [state, setState] = useState<WidgetState | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (window.rail) {
      window.rail.onState(setState);
      window.rail.requestState();
    } else {
      const q = new URLSearchParams(location.search);
      const ago = Number(q.get('ago') ?? 40);
      const stale = q.get('stale');
      const src = new FixtureSource(3, q.has('transfer'));
      src.searchTrips('', '', new Date(Date.now() - ago * 60_000)).then(async ([trip]) => {
        const rt = await src.fetchRealtime(trip);
        if (stale != null) rt.fetchedAt = Date.now() - Number(stale) * 60_000;
        setState({ trip, realtime: rt });
      });
    }
    const id = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(id);
  }, []);

  // Keep the window exactly as tall as the card.
  useLayoutEffect(() => {
    const h = document.body.scrollHeight;
    window.rail?.resize(h);
  });

  if (!state?.trip) return <div className="card empty">אין נסיעה פעילה</div>;
  return <Widget trip={state.trip} realtime={state.realtime} thresholds={state.thresholds} now={now} onHide={() => window.rail?.hide()} />;
}
