const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs/promises"); // Use promises for async/await

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  mainWindow.loadFile(path.join(__dirname, "index.html"));
  mainWindow.webContents.openDevTools();
}

const recentFilePath = path.join(app.getPath("userData"), "recent.json");

async function loadRecentFiles() {
  try {
    const data = await fs.readFile(recentFilePath, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveRecentFiles(list) {
  await fs.writeFile(recentFilePath, JSON.stringify(list, null, 2));
}

ipcMain.handle("recent-load", async () => {
  return await loadRecentFiles();
});

ipcMain.handle("recent-add", async (event, filePath) => {
  let list = await loadRecentFiles();

  list = list.filter((p) => p !== filePath);

  list.unshift(filePath);

  list = list.slice(0, 10);

  await saveRecentFiles(list);
  return list;
});

ipcMain.handle("open-file-direct", async (event, filePath) => {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return { filePath, content };
  } catch (err) {
    console.error("Failed to open recent file:", err);
    return null;
  }
});

ipcMain.handle("file-open", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [
      { name: "Code Files", extensions: ["js", "css", "html"] },
      { name: "Text Files", extensions: ["txt"] },
    ],
  });

  if (canceled || filePaths.length === 0) return null;

  const filePath = filePaths[0];
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return { content, filePath };
  } catch (err) {
    console.error("Failed to read file:", err);
    return null;
  }
});

ipcMain.handle("file-save", async (event, content) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    filters: [
      { name: "Code Files", extensions: ["js", "css", "html"] },
      { name: "Text Files", extensions: ["txt"] },
    ],
  });

  if (canceled || !filePath) return null;

  try {
    await fs.writeFile(filePath, content, "utf-8");
    return filePath;
  } catch (err) {
    console.error("Failed to save file:", err);
    return null;
  }
});

ipcMain.handle("confirm-close-tab", async (event, fileName) => {
  const result = await dialog.showMessageBox({
    type: "question",
    buttons: ["Save", "Don't Save", "Cancel"],
    defaultId: 0,
    cancelId: 2,
    message: `Do you want to save changes to "${fileName}"?`,
  });

  return result.response;
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
