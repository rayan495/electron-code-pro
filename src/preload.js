const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  openFile: () => ipcRenderer.invoke("file-open"),
  saveFile: (content) => ipcRenderer.invoke("file-save", content),
  confirmCloseTab: (fileName) =>
    ipcRenderer.invoke("confirm-close-tab", fileName),
  recentLoad: () => ipcRenderer.invoke("recent-load"),
  recentAdd: (filePath) => ipcRenderer.invoke("recent-add", filePath),
  openFileDirect: (filePath) =>
    ipcRenderer.invoke("open-file-direct", filePath),
});
