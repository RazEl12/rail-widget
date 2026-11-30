import { contextBridge, ipcRenderer } from 'electron';
import type { RailBackend, WidgetState } from '../shared';

const bridge: RailBackend = {
  onState: (cb) => ipcRenderer.on('state', (_e, s: WidgetState) => cb(s)),
  requestState: () => ipcRenderer.send('request-state'),
  stations: () => ipcRenderer.invoke('stations'),
  search: (from, to) => ipcRenderer.invoke('search', from, to),
  selectTrip: (trip) => ipcRenderer.invoke('select-trip', trip),
  clearTrip: () => ipcRenderer.invoke('clear-trip'),
  hide: () => ipcRenderer.send('hide'),
  resize: (height) => ipcRenderer.send('resize', height),
};

contextBridge.exposeInMainWorld('rail', bridge);
