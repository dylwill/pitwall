const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const { execFile } = require('child_process');
const fs = require('fs');

let mainWindow;
let pollInterval;
let demoT = 0;

const READER_EXE = path.join(__dirname, 'irsdk_reader.exe');

function createWindow() {
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  mainWindow = new BrowserWindow({
    width: 520, height: 180,
    x: width - 540, y: 20,
    transparent: true, frame: false,
    alwaysOnTop: true, resizable: true,
    minWidth: 360, minHeight: 140,
    skipTaskbar: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));
  mainWindow.on('closed', () => { mainWindow = null; stopPolling(); });
}

function readIRacing(callback) {
  if (!fs.existsSync(READER_EXE)) {
    callback(null);
    return;
  }
  execFile(READER_EXE, [], { timeout: 1500, windowsHide: true }, (err, stdout) => {
    if (err || !stdout) return callback(null);
    try {
      const data = JSON.parse(stdout.trim());
      callback(data);
    } catch (e) {
      callback(null);
    }
  });
}

function buildPayload(t) {
  const fuelLevel      = t.FuelLevel         || 0;
  const fuelPerHour    = t.FuelUsePerHour    || 0;
  const lastLapTime    = t.LapLastLapTime    || 0;
  const currentLap     = t.Lap               || 0;
  const sessionTimeRem = t.SessionTimeRemain || 0;
  const playerPos      = t.PlayerCarPosition || 1;
  const playerIdx      = t.PlayerCarIdx      || 0;

  const avgLapTime = lastLapTime > 0 ? lastLapTime : 90;
  const fuelPerLap = fuelPerHour > 0 && avgLapTime > 0
    ? (fuelPerHour / 3600) * avgLapTime : 0;

  // SessionTimeRemain can be wildly out of range when not in a timed session
  const validTimeRem = sessionTimeRem > 0 && sessionTimeRem < 86400 ? sessionTimeRem : 0;
  const lapsRemaining = avgLapTime > 0 && validTimeRem > 0
    ? Math.ceil(validTimeRem / avgLapTime) : 0;
  const fuelLapsRem   = fuelPerLap > 0 ? fuelLevel / fuelPerLap : 0;
  const surplusLaps   = lapsRemaining > 0 ? fuelLapsRem - lapsRemaining : fuelLapsRem;
  const optimalPitLap = currentLap + Math.max(1, Math.floor(fuelLapsRem * 0.85));
  const pitLoss       = 22.0;
  const savePerLap    = surplusLaps < 0
    ? Math.abs(surplusLaps * fuelPerLap / Math.max(lapsRemaining, 1)) : 0;

  const carIdxPos    = t.CarIdxPosition   || [];
  const carIdxLapPct = t.CarIdxLapDistPct || [];
  const carIdxLap    = t.CarIdxLap        || [];
  const playerLapPct = carIdxLapPct[playerIdx] || 0;
  const playerLapNum = carIdxLap[playerIdx]    || currentLap;

  let gapAhead = null, gapBehind = null;
  for (let i = 0; i < carIdxPos.length; i++) {
    if (i === playerIdx || carIdxPos[i] <= 0) continue;
    const otherLap = carIdxLap[i] || 0;
    const otherPct = carIdxLapPct[i] || 0;
    if (otherLap < 0 || otherPct < 0) continue;
    const lapDiff = (playerLapNum + playerLapPct) - (otherLap + otherPct);
    const gap = parseFloat((Math.abs(lapDiff) * avgLapTime).toFixed(1));
    if (carIdxPos[i] === playerPos - 1) gapAhead  = gap;
    if (carIdxPos[i] === playerPos + 1) gapBehind = gap;
  }

  const lapsAfterPit = Math.max(1, lapsRemaining - 1);
  const deltaNeeded  = gapAhead !== null && lapsRemaining > 0 ? (gapAhead + pitLoss) / lapsAfterPit : null;
  const paceTarget   = deltaNeeded !== null ? avgLapTime - deltaNeeded : null;
  const lapsToClose  = deltaNeeded && deltaNeeded > 0 ? Math.ceil(gapAhead / deltaNeeded) : null;

  return {
    connected: true, demo: false,
    fuel: {
      level:         parseFloat(fuelLevel.toFixed(1)),
      perLap:        parseFloat(fuelPerLap.toFixed(2)),
      lapsRemaining: parseFloat(fuelLapsRem.toFixed(1)),
      surplusLaps:   parseFloat(surplusLaps.toFixed(1)),
      savePerLap:    parseFloat(savePerLap.toFixed(3))
    },
    race: { currentLap, lapsRemaining, position: playerPos, avgLapTime: parseFloat(avgLapTime.toFixed(3)) },
    pit: {
      optimalLap: optimalPitLap, pitLossTime: pitLoss,
      exitGapAhead:  gapAhead  !== null ? parseFloat((gapAhead  - pitLoss).toFixed(1)) : null,
      exitGapBehind: gapBehind !== null ? parseFloat((gapBehind - pitLoss).toFixed(1)) : null
    },
    pace: {
      lastLap:     parseFloat(avgLapTime.toFixed(3)),
      targetLap:   paceTarget  !== null ? parseFloat(paceTarget.toFixed(3))  : null,
      deltaNeeded: deltaNeeded !== null ? parseFloat(deltaNeeded.toFixed(3)) : null,
      gapAhead, lapsToClose
    }
  };
}

function sendDemoData() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const lapsRem     = Math.max(1, 12 - Math.floor(demoT / 10));
  const fuelLevel   = Math.max(0, 26.4 - demoT * 0.115);
  const fuelPerLap  = 2.31;
  const fuelLapsRem = fuelLevel / fuelPerLap;
  const surplus     = fuelLapsRem - lapsRem;
  const gapAhead    = Math.max(0.5, 5.2 - demoT * 0.08);
  const pitLoss     = 22.0;
  const lapsAfterPit = Math.max(1, lapsRem - 1);
  const deltaNeeded  = (gapAhead + pitLoss) / lapsAfterPit;
  const avgLap      = 103.6;

  mainWindow.webContents.send('strategy-update', {
    connected: false, demo: true,
    fuel: {
      level: parseFloat(fuelLevel.toFixed(1)), perLap: fuelPerLap,
      lapsRemaining: parseFloat(fuelLapsRem.toFixed(1)),
      surplusLaps: parseFloat(surplus.toFixed(1)),
      savePerLap: surplus < 0 ? parseFloat((Math.abs(surplus) * fuelPerLap / lapsRem).toFixed(3)) : 0
    },
    race: { currentLap: Math.floor(demoT / 5) + 14, lapsRemaining: lapsRem, position: 5, avgLapTime: avgLap },
    pit: {
      optimalLap: Math.floor(demoT / 5) + 14 + Math.max(1, Math.floor(fuelLapsRem * 0.85)),
      pitLossTime: pitLoss,
      exitGapAhead:  parseFloat((gapAhead - pitLoss).toFixed(1)),
      exitGapBehind: parseFloat((8.4 - pitLoss).toFixed(1))
    },
    pace: {
      lastLap: avgLap, targetLap: parseFloat((avgLap - deltaNeeded).toFixed(3)),
      deltaNeeded: parseFloat(deltaNeeded.toFixed(3)),
      gapAhead: parseFloat(gapAhead.toFixed(1)),
      lapsToClose: Math.ceil(gapAhead / deltaNeeded)
    }
  });
  demoT += 0.5;
}

function startPolling() {
  pollInterval = setInterval(() => {
    readIRacing((data) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (data && data.connected) {
        mainWindow.webContents.send('strategy-update', buildPayload(data));
      } else {
        sendDemoData();
      }
    });
  }, 500);
}

function stopPolling() {
  if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
}

ipcMain.on('request-data', () => { demoT = 0; sendDemoData(); });

app.whenReady().then(() => { createWindow(); startPolling(); });
app.on('window-all-closed', () => { stopPolling(); app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
