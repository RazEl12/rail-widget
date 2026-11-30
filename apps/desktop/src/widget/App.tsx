import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Trip } from '@rail/core';
import type { WidgetState } from '../shared';
import { demoBackend } from './backend';
import { Picker } from './Picker';
import { Widget } from './Widget';

/**
 * In Electron the backend is the main process (window.rail, live data).
 * In a plain browser (npm run demo) it is a sample-data backend, see backend.ts.
 */
export function App() {
  const backend = useMemo(() => window.rail ?? demoBackend(), []);
  const [state, setState] = useState<WidgetState | null>(null);
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(Date.now());
  // Id of a trip just chosen in the picker, until the backend confirms it.
  const pending = useRef<string | null>(null);

  useEffect(() => {
    // State arrives on every real-time poll. It must never close the picker by itself:
    // only clicking a train does (see choose below).
    backend.onState((s) => {
      if (pending.current) {
        // Ignore updates about the previous trip that were already on their way.
        if (s.trip?.id !== pending.current) return;
        pending.current = null;
      }
      setState(s);
    });
    backend.requestState();
    const id = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(id);
  }, [backend]);

  // Keep the window exactly as tall as the card.
  useLayoutEffect(() => {
    backend.resize(document.body.scrollHeight);
  });

  const choose = async (trip: Trip) => {
    // Show the chosen train at once; the backend's state for it follows.
    pending.current = trip.id;
    setState((s) => ({ ...s, trip, realtime: { delays: {}, fetchedAt: null } }));
    setPicking(false);
    try {
      await backend.selectTrip(trip);
    } catch {
      pending.current = null;
    }
  };

  if (!state?.trip || picking) {
    return <Picker backend={backend} onSelect={choose} onCancel={state?.trip ? () => setPicking(false) : undefined} />;
  }
  return (
    <Widget
      trip={state.trip}
      realtime={state.realtime}
      thresholds={state.thresholds}
      now={now}
      onHide={() => backend.hide()}
      onChange={() => setPicking(true)}
      onEnd={() => backend.clearTrip()}
      onQuit={() => backend.quit()}
      checkedAt={state.checkedAt}
    />
  );
}
