import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Realtime, Trip } from '@rail/core';
import { FixtureSource, type TripSource } from '@rail/data';
import type { WidgetState } from '../shared';

const POLL_MS = 30_000;
const MAX_BACKOFF_MS = 5 * 60_000;

// For now: sample data. Swap for a real TripSource once the data source is decided.
const source: TripSource = new FixtureSource(3);

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let state: WidgetState = { trip: null, realtime: { delays: {}, fetchedAt: null } };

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
    state = saved;
    return saved.trip;
  }
  // Demo: a sample trip that left 35 minutes ago.
  const [trip] = await source.searchTrips('', '', new Date(Date.now() - 35 * 60_000));
  state = { trip, realtime: { delays: {}, fetchedAt: null } };
  await saveState();
  return trip;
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
