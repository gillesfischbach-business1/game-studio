// Schmale Brücke zwischen Spielfenster und Desktop-App: nur diese drei Funktionen, kein Node im Spiel.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopApp', {
  /** Speichert ein Foto (PNG/JPEG als data-URL) im Bilder-Ordner. Antwort: { ok, file } oder { ok: false, error } */
  savePhoto: (dataUrl) => ipcRenderer.invoke('save-photo', dataUrl),
  /** Öffnet den Ordner mit den gespeicherten Fotos */
  openPhotos: () => ipcRenderer.invoke('open-photos'),
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
});
