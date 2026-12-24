// © 2026 Isaac Flake. All Rights Reserved.
/* the only thing the game is told: that it is the app, which version, and how to quit */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('torcainApp', { platform: process.platform, quit: () => ipcRenderer.send('quit') });
