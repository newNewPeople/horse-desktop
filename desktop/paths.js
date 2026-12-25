const fs = require("fs");
const path = require("path");
const { app } = require("electron");

function isPackaged() {
  return app.isPackaged;
}

function projectRoot() {
  // Packaged layout (electron-builder extraResources):
  //   resources/app      → Next standalone
  //   resources/drizzle  → migrations
  //   resources/runtime  → pgsql / worker / node
  if (isPackaged()) {
    return path.join(process.resourcesPath, "app");
  }
  return path.resolve(__dirname, "..");
}

function runtimeRoot() {
  if (isPackaged()) {
    return path.join(process.resourcesPath, "runtime");
  }
  return path.join(__dirname, "runtime");
}

function drizzleRoot() {
  if (isPackaged()) {
    return path.join(process.resourcesPath, "drizzle");
  }
  return path.join(projectRoot(), "drizzle");
}

function userDataRoot() {
  return app.getPath("userData");
}

/**
 * Resolve filesystem layout for desktop runtime.
 * Packaged: resources/runtime/{pgsql,node,worker}
 * Dev: desktop/runtime/... or fall back to repo tools / external services.
 */
function resolveDesktopPaths() {
  const userData = userDataRoot();
  const runtime = runtimeRoot();
  const root = projectRoot();

  const uploadsDir = path.join(userData, "uploads");
  const pgDataDir = path.join(userData, "pgdata");
  const logsDir = path.join(userData, "logs");
  const pgLogFile = path.join(logsDir, "postgres.log");
  const pgShellLogFile = path.join(logsDir, "postgres-shell.log");
  const nextLogFile = path.join(logsDir, "next.log");
  const workerLogFile = path.join(logsDir, "worker.log");

  for (const dir of [uploadsDir, pgDataDir, logsDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const pgsqlHome = path.join(runtime, "pgsql");
  const nodeHome = path.join(runtime, "node");
  const workerHome = path.join(runtime, "worker");

  const isWin = process.platform === "win32";
  const pgBin = path.join(pgsqlHome, "bin");
  const nodeBin = isWin
    ? path.join(nodeHome, "node.exe")
    : path.join(nodeHome, "bin", "node");
  const workerExe = isWin
    ? path.join(workerHome, "worker.exe")
    : path.join(workerHome, "worker");

  return {
    isPackaged: isPackaged(),
    root,
    runtime,
    userData,
    uploadsDir,
    pgDataDir,
    logsDir,
    pgLogFile,
    pgShellLogFile,
    nextLogFile,
    workerLogFile,
    pgsqlHome,
    pgBin,
    pgCtl: path.join(pgBin, isWin ? "pg_ctl.exe" : "pg_ctl"),
    initdb: path.join(pgBin, isWin ? "initdb.exe" : "initdb"),
    psql: path.join(pgBin, isWin ? "psql.exe" : "psql"),
    createdb: path.join(pgBin, isWin ? "createdb.exe" : "createdb"),
    nodeBin: fs.existsSync(nodeBin) ? nodeBin : "node",
    hasBundledNode: fs.existsSync(nodeBin),
    hasBundledPostgres: fs.existsSync(
      path.join(pgBin, isWin ? "pg_ctl.exe" : "pg_ctl")
    ),
    hasBundledWorker: fs.existsSync(workerExe),
    workerExe,
    workerHome,
    workerSource: isPackaged()
      ? path.join(process.resourcesPath, "worker-src")
      : path.join(path.resolve(__dirname, ".."), "horse-analysis-worker"),
    // Prefer Next standalone server; fall back to custom tsup bundle in monorepo root.
    serverEntry: (() => {
      const standaloneServer = path.join(root, "server.js");
      const repoRoot = isPackaged()
        ? process.resourcesPath
        : path.resolve(__dirname, "..");
      const customServer = path.join(repoRoot, "dist", "server.js");
      if (fs.existsSync(standaloneServer)) return standaloneServer;
      if (fs.existsSync(customServer)) return customServer;
      return standaloneServer;
    })(),
    drizzleDir: drizzleRoot(),
    repoRoot: isPackaged()
      ? process.resourcesPath
      : path.resolve(__dirname, ".."),
    nextPort: Number(process.env.DESKTOP_NEXT_PORT || 5000),
    workerPort: Number(process.env.DESKTOP_WORKER_PORT || 8000),
    pgPort: Number(process.env.DESKTOP_PG_PORT || 5432),
    pgUser: process.env.DESKTOP_PG_USER || "horse",
    pgPassword: process.env.DESKTOP_PG_PASSWORD || "horse",
    pgDatabase: process.env.DESKTOP_PG_DATABASE || "horse_local",
  };
}

function buildServiceEnv(paths) {
  const databaseUrl = `postgresql://${paths.pgUser}:${paths.pgPassword}@127.0.0.1:${paths.pgPort}/${paths.pgDatabase}`;
  return {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(paths.nextPort),
    DATABASE_URL: databaseUrl,
    STORAGE_BACKEND: "local",
    NEXT_PUBLIC_STORAGE_BACKEND: "local",
    LOCAL_STORAGE_DIR: paths.uploadsDir,
    PYTHON_SERVICE_URL: `http://127.0.0.1:${paths.workerPort}`,
    INTERNAL_SERVICE_TOKEN: process.env.INTERNAL_SERVICE_TOKEN || "desktop-local-token",
    // Worker
    MODEL_PROVIDER: process.env.MODEL_PROVIDER || "doubao",
  };
}

module.exports = {
  resolveDesktopPaths,
  buildServiceEnv,
};
