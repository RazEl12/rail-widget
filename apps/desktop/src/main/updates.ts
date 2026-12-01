// Auto-updates.
//
// Windows: electron-updater does the real thing — it reads latest.yml from the GitHub release,
// downloads the new installer in the background, and installs it on the next quit. No code signing
// is needed for this on Windows.
//
// macOS: a silent auto-update needs a real Apple Developer ID signature (paid), which this app does
// not have (it is signed ad hoc). So instead we just ask GitHub for the latest release, and if it is
// newer we show a notification and offer a tray item that opens the download page. The user updates
// by hand, but at least they know. When the app gets a real signature, Windows and macOS can share
// the electron-updater path.

import { app, Notification, shell } from 'electron';
// Static imports so esbuild compiles them to require(), which (unlike a dynamic import())
// can load from inside the packaged app.asar. A dynamic import() failed silently there,
// so the Windows updater never ran.
import { autoUpdater } from 'electron-updater';
import log from 'electron-log';
import { isNewerVersion, versionBumpKind } from '@rail/core';

const REPO = 'RazElezra/rail-widget';
const DOWNLOAD_PAGE = `https://github.com/${REPO}/releases/latest`;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000; // every 6 hours
const FIRST_CHECK_MS = 10 * 1000; // a few seconds after launch, so it never slows startup

const isMac = process.platform === 'darwin';

/** 'none': nothing to do. 'downloaded' (Windows): ready to install. 'available' (macOS): ready to download. */
export type UpdateState = 'none' | 'downloaded' | 'available';
let state: UpdateState = 'none';
let downloadUrl = DOWNLOAD_PAGE;
let onChange: (() => void) | null = null;
let he: () => boolean = () => false;

export const updateState = (): UpdateState => state;

/** Start checking for updates. No-op in dev, tests and the demo, so they never hit the network. */
export function initUpdates(opts: { onChange: () => void; he: () => boolean }): void {
  onChange = opts.onChange;
  he = opts.he;
  if (!app.isPackaged || process.env.RAIL_TEST === '1' || process.env.RAIL_DEMO === '1') return;
  if (isMac) initMac();
  else initWindows();
}

/** Windows: restart now and install the downloaded update. */
export function installUpdate(): void {
  if (!isMac) autoUpdater.quitAndInstall();
}

/** macOS: open the release page so the user can download the new version. */
export function openDownloadPage(): void {
  void shell.openExternal(downloadUrl);
}

function set(next: UpdateState, url?: string) {
  if (url) downloadUrl = url;
  if (next === state) return;
  state = next;
  onChange?.();
}

/** Turn a GitHub release description into one short line fit for a notification. */
function cleanNotes(body: string | undefined): string {
  if (!body) return '';
  const text = body
    .replace(/\r/g, '')
    .replace(/^#+\s*/gm, '') // markdown headings
    .replace(/^[-*]\s*/gm, '• ') // bullets
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('  ')
    .trim();
  return text.length > 180 ? `${text.slice(0, 177)}…` : text;
}

function notify(body: string, onClick?: () => void) {
  if (!Notification.isSupported()) return;
  const title = he() ? 'יש גרסה חדשה של Rail Widget' : 'A new version of Rail Widget is available';
  const n = new Notification({ title, body });
  if (onClick) n.on('click', onClick);
  n.show();
}

function initWindows() {
  autoUpdater.logger = log;
  log.transports.file.level = 'info';
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (info) => log.info('[updates] update available', info.version));
  autoUpdater.on('update-not-available', () => log.info('[updates] no update'));
  autoUpdater.on('download-progress', (p) => log.info(`[updates] downloading ${Math.round(p.percent)}%`));
  autoUpdater.on('update-downloaded', () => {
    set('downloaded');
    notify(he() ? 'תותקן בפעם הבאה שתצא מהאפליקציה' : 'It will install the next time you quit');
  });
  autoUpdater.on('error', (e) => log.error('[updates]', e));
  const check = () => autoUpdater.checkForUpdates().catch((e) => log.error('[updates]', e));
  setTimeout(check, FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS).unref();
}

function initMac() {
  // Remember which version we already told the user about, so the notification shows once per
  // version, not on every 6-hour check.
  let notifiedVersion = '';
  const check = async () => {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { 'User-Agent': 'Rail-Widget', Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { tag_name?: string; html_url?: string; body?: string };
      const latest = (data.tag_name ?? '').replace(/^v/, '');
      if (latest && isNewerVersion(latest, app.getVersion())) {
        set('available', data.html_url);
        // A popup only for a significant release (minor or major bump, e.g. 0.3.0 or 1.0.0). A small
        // patch (0.2.8 -> 0.2.9) stays quiet: the "Download" item is still in the tray menu, no popup.
        const kind = versionBumpKind(app.getVersion(), latest);
        const significant = kind === 'major' || kind === 'minor';
        if (significant && notifiedVersion !== latest) {
          notifiedVersion = latest;
          // The message is whatever you wrote in the GitHub release description — so you can tell
          // people "recommended update" on the ones that matter. Falls back to a default if empty.
          const notes = cleanNotes(data.body);
          const body = notes
            ? `${he() ? 'גרסה' : 'Version'} ${latest} — ${notes}`
            : `${he() ? 'גרסה' : 'Version'} ${latest} ${he() ? 'זמינה. לחצו להורדה.' : 'is available. Click to download.'}`;
          notify(body, openDownloadPage);
        }
      }
    } catch (e) {
      log.error('[updates]', e);
    }
  };
  setTimeout(check, FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS).unref();
}
