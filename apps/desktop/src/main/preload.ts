import { contextBridge, ipcRenderer } from 'electron';
import type { RailBridge, WidgetState } from '../shared';

const bridge: RailBridge = {
  onState: (cb) => ipcRenderer.on('state', (_e, s: WidgetState) => cb(s)),
  requestState: () => ipcRenderer.send('request-state'),
  hide: () => ipcRenderer.send('hide'),
  resize: (height) => ipcRenderer.send('resize', height),
};

contextBridge.exposeInMainWorld('rail', bridge);
