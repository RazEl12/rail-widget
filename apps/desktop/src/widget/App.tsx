import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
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

  useEffect(() => {
    backend.onState((s) => {
      setState(s);
      if (s.trip) setPicking(false);
    });
    backend.requestState();
    const id = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(id);
  }, [backend]);

  // Keep the window exactly as tall as the card.
  useLayoutEffect(() => {
    backend.resize(document.body.scrollHeight);
  });

  if (!state?.trip || picking) {
    return <Picker backend={backend} onCancel={state?.trip ? () => setPicking(false) : undefined} />;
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
    />
  );
}
