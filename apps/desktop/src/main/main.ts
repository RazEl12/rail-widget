import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Realtime, Trip } from '@rail/core';
import { FixtureSource, StrideSource, type TripSource } from '@rail/data';
import type { WidgetState } from '../shared';

// Stride's data updates once a minute, so polling faster gains nothing.
const POLL_MS = 60_000;
const MAX_BACKOFF_MS = 5 * 60_000;

// Live data from the Open Bus Stride API. RAIL_DEMO=1 uses the built-in sample trip instead.
// Until the picker window exists, the trip comes from RAIL_FROM / RAIL_TO (station names or codes).
const demo = process.env.RAIL_DEMO === '1';
const source: TripSource = demo ? new FixtureSource(3) : new StrideSource();
// Stride's GPS data is ~5-8 minutes old by the time we see it, so "live" must allow for that.
const thresholds = demo ? undefined : { liveForMinutes: 10, estimatedForMinutes: 25 };

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let state: WidgetState = { trip: null, realtime: { delays: {}, fetchedAt: null }, thresholds };

const dataFile = () => path.join(app.getPath('userData'), 'current-trip.json');
const boundsFile = () => path.join(app.getPath('userData'), 'window.json');

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

async function saveState() {
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await fs.writeFile(dataFile(), JSON.stringify(state));
}

function send() {
  win?.webContents.send('state', state);
}

async function createWindow() {
  const saved = await readJson<Electron.Rectangle>(boundsFile());
  const area = screen.getPrimaryDisplay().workArea;
  const width = 300;
  const height = 400;

  win = new BrowserWindow({
    width,
    height,
    x: saved?.x ?? area.x + area.width - width - 16,
    y: saved?.y ?? area.y + 16,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: false },
  });

  // Stay above other windows, including apps in full screen, on every Space.
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  win.on('moved', () => {
    if (win) fs.writeFile(boundsFile(), JSON.stringify(win.getBounds())).catch(() => {});
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) await win.loadURL(devUrl);
  else await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  send();
}

function createTray() {
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle('🚆');
  tray.setToolTip('Rail widget');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show / hide', click: () => (win?.isVisible() ? win.hide() : win?.show()) },
      { type: 'separator' },
      { label: 'Quit', role: 'quit' },
    ]),
  );
}

/** Poll for delays. On failure keep the last known data and back off; the widget keeps estimating. */
async function pollLoop(failures = 0) {
  let wait = POLL_MS;
  if (state.trip) {
    try {
      const rt: Realtime = await source.fetchRealtime(state.trip);
      state = { ...state, realtime: rt };
      await saveState();
      send();
    } catch (err) {
      failures++;
      wait = Math.min(POLL_MS * 2 ** failures, MAX_BACKOFF_MS);
      console.warn(`realtime fetch failed (${failures}), retry in ${wait / 1000}s:`, err);
      setTimeout(() => pollLoop(failures), wait);
      return;
    }
  }
  setTimeout(() => pollLoop(0), wait);
}

async function loadTrip(): Promise<Trip | null> {
  // Restore the trip saved before a restart, if it has not ended yet.
  const saved = await readJson<WidgetState>(dataFile());
  const last = saved?.trip?.legs.at(-1)?.stops.at(-1)?.arrival;
  if (saved?.trip && last && last > Date.now() - 30 * 60_000) {
    state = { ...saved, thresholds };
    return saved.trip;
  }
  const from = process.env.RAIL_FROM;
  const to = process.env.RAIL_TO;
  let trip: Trip | undefined;
  if (demo) {
    // A sample trip that left 35 minutes ago.
    [trip] = await source.searchTrips('', '', new Date(Date.now() - 35 * 60_000));
  } else if (from && to) {
    // The train on the way right now, or else the next one.
    const trips = await source.searchTrips(from, to, new Date(Date.now() - 90 * 60_000));
    const now = Date.now();
    trip = trips.find((t) => (t.legs.at(-1)!.stops.at(-1)!.arrival ?? 0) > now);
  }
  state = { trip: trip ?? null, realtime: { delays: {}, fetchedAt: null }, thresholds };
  if (trip) await saveState();
  return trip ?? null;
}

ipcMain.on('request-state', send);
ipcMain.on('hide', () => win?.hide());
ipcMain.on('resize', (_e, height: number) => {
  if (!win || !Number.isFinite(height)) return;
  const [w] = win.getSize();
  win.setSize(w, Math.min(Math.max(Math.ceil(height), 120), 900));
});

app.whenReady().then(async () => {
  if (process.platform === 'darwin') app.dock?.hide();
  await loadTrip();
  await createWindow();
  createTray();
  pollLoop();
});

app.on('window-all-closed', () => {
  /* keep running in the menu bar */
});
