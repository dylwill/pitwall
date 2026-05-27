const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pitwall', {
  onStrategyUpdate: (callback) => {
    ipcRenderer.on('strategy-update', (event, data) => callback(data));
  },
  requestData: () => {
    ipcRenderer.send('request-data');
  }
});
