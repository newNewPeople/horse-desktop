const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { createFileLogger } = require("./logger");
const { waitForHttp } = require("./wait");

function workerEnv(paths, env) {
  return {
    ...env,
    PORT: String(paths.workerPort),
    DATABASE_URL: env.DATABASE_URL,
    STORAGE_BACKEND: "local",
    LOCAL_STORAGE_DIR: paths.uploadsDir,
    INTERNAL_SERVICE_TOKEN: env.INTERNAL_SERVICE_TOKEN,
  };
}

async function startBundledWorker(paths, env) {
  const logger = createFileLogger(paths.workerLogFile);
  const child = spawn(paths.workerExe, [], {
    cwd: paths.workerHome,
    env: workerEnv(paths, env),
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => logger.childStdout(d));
  child.stderr.on("data", (d) => logger.childStderr(d));

  const health = `http://127.0.0.1:${paths.workerPort}/health`;
  await waitForHttp(health, 60000);
  logger.info("Bundled worker ready.");
  return {
    child,
    stop() {
      if (!child.killed) child.kill();
      logger.close();
    },
  };
}

function resolvePython() {
  const candidates =
    process.platform === "win32"
      ? ["python", "py"]
      : ["python3", "python"];
  for (const cmd of candidates) {
    try {
      const { spawnSync } = require("child_process");
      const r = spawnSync(cmd, ["--version"], { encoding: "utf8" });
      if (r.status === 0) return cmd;
    } catch {
      // continue
    }
  }
  return null;
}

/**
 * Dev / fallback: run uvicorn from horse-analysis-worker source.
 * Soft-fails if Python or deps missing — AI will degrade.
 */
async function startSourceWorker(paths, env) {
  const logger = createFileLogger(paths.workerLogFile);
  const python = resolvePython();
  if (!python) {
    logger.info("No Python found; worker not started (AI will degrade).");
    logger.close();
    return null;
  }

  if (!fs.existsSync(paths.workerSource)) {
    logger.info("Worker source missing; skip.");
    logger.close();
    return null;
  }

  const child = spawn(
    python,
    ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(paths.workerPort)],
    {
      cwd: paths.workerSource,
      env: workerEnv(paths, env),
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  child.stdout.on("data", (d) => logger.childStdout(d));
  child.stderr.on("data", (d) => logger.childStderr(d));

  try {
    await waitForHttp(`http://127.0.0.1:${paths.workerPort}/health`, 45000);
  } catch (err) {
    logger.info(`Worker failed to become healthy: ${err.message}`);
    if (!child.killed) child.kill();
    logger.close();
    return null;
  }

  logger.info("Source worker ready.");
  return {
    child,
    stop() {
      if (!child.killed) child.kill();
      logger.close();
    },
  };
}

async function startWorker(paths, env) {
  if (paths.hasBundledWorker) {
    return startBundledWorker(paths, env);
  }
  return startSourceWorker(paths, env);
}

module.exports = { startWorker };
