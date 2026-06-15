const { app, BrowserWindow, ipcMain, desktopCapturer } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 600,
    height: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webviewTag: true
    }
  });

  mainWindow.loadFile('index.html');

  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('get-desktop-audio-stream-id', async () => {
  try {
    const sources = await desktopCapturer.getSources({ types: ['window', 'screen'] });
    let screenSource = sources.find(s => s.name === 'Entire screen' || s.name === 'Screen 1');
    if (!screenSource) {
       screenSource = sources.find(s => s.id.startsWith('screen:'));
    }
    return screenSource ? screenSource.id : null;
  } catch (e) {
    return null;
  }
});

ipcMain.on('resize-window', (event, { width, height }) => {
  if (mainWindow) {
    mainWindow.setSize(width, height, true);
  }
});

ipcMain.on('close-app', () => {
  app.quit();
});
