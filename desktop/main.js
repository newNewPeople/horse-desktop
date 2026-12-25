const { app, BrowserWindow, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { resolveDesktopPaths, buildServiceEnv } = require("./paths");
const { startPostgres, useExternalPostgres } = require("./services/postgres");
const { startNextServer, startNextDev } = require("./services/next-server");
const { startWorker } = require("./services/worker");
const { runMigrations } = require("./services/migrate");

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {{ stop: () => void }[]} */
const managed = [];

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function showFatal(title, message) {
  dialog.showErrorBox(title, message);
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: "马队分析系统",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    shell.openExternal(target);
    return { action: "deny" };
  });

  mainWindow.loadURL(url);
}

async function bootServices() {
  const paths = resolveDesktopPaths();
  const env = buildServiceEnv(paths);
  const bootLog = path.join(paths.logsDir, "boot.log");
  const log = (msg) => {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    fs.appendFileSync(bootLog, line);
    console.log(msg);
  };

  log("Desktop boot starting...");
  log(`userData=${paths.userData}`);
  log(`runtime=${paths.runtime}`);
  log(`bundledPostgres=${paths.hasBundledPostgres} bundledWorker=${paths.hasBundledWorker}`);

  // 1) Postgres
  let pg;
  if (paths.hasBundledPostgres) {
    log("Starting bundled PostgreSQL...");
    pg = await startPostgres(paths);
  } else if (process.env.DESKTOP_EXTERNAL_DB === "0") {
    throw new Error(
      "未找到内嵌 PostgreSQL。请运行 desktop/scripts/prepare-windows-runtime.ps1 准备 runtime。"
    );
  } else {
    log("No bundled Postgres — trying external 127.0.0.1...");
    try {
      pg = await useExternalPostgres(paths);
      log("External PostgreSQL is reachable.");
    } catch {
      throw new Error(
        `无法连接 PostgreSQL（127.0.0.1:${paths.pgPort}）。\n` +
          "开发环境请先 docker compose up -d postgres，或准备 desktop/runtime/pgsql。"
      );
    }
  }
  managed.push(pg);

  // 2) Migrate
  log("Running migrations...");
  runMigrations(paths, env);

  // 3) Next
  log("Starting Next server...");
  const useDev =
    !app.isPackaged &&
    (process.env.DESKTOP_NEXT_DEV === "1" ||
      !fs.existsSync(paths.serverEntry));
  const next = useDev
    ? await startNextDev(paths, env)
    : await startNextServer(paths, env);
  managed.push(next);

  // 4) Worker (soft-fail → AI degrade)
  log("Starting analysis worker...");
  try {
    const worker = await startWorker(paths, env);
    if (worker) {
      managed.push(worker);
      log("Worker started.");
    } else {
      log("Worker not started; AI analysis will be unavailable.");
    }
  } catch (err) {
    log(`Worker start failed: ${err instanceof Error ? err.message : String(err)}`);
  }

  return next.url;
}

async function startApp() {
  try {
    const url = await bootServices();
    createWindow(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    stopAll();
    showFatal("马队桌面端启动失败", message);
    app.quit();
  }
}

function stopAll() {
  for (const svc of [...managed].reverse()) {
    try {
      svc.stop();
    } catch (err) {
      console.error("stop error", err);
    }
  }
  managed.length = 0;
}

if (gotLock) {
  app.whenReady().then(startApp);

  app.on("window-all-closed", () => {
    stopAll();
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    stopAll();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && managed.length > 0) {
      const paths = resolveDesktopPaths();
      createWindow(`http://127.0.0.1:${paths.nextPort}`);
    }
  });
}
