const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { createFileLogger } = require("./logger");
const { waitForTcp } = require("./wait");

function run(bin, args, opts = {}) {
  const result = spawnSync(bin, args, {
    encoding: "utf8",
    windowsHide: true,
    ...opts,
  });
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || "").trim();
    throw new Error(`${bin} ${args.join(" ")} 失败: ${err || `exit ${result.status}`}`);
  }
  return result;
}

function pgEnv(paths) {
  return {
    ...process.env,
    PGUSER: paths.pgUser,
    PGPASSWORD: paths.pgPassword,
    PGHOST: "127.0.0.1",
    PGPORT: String(paths.pgPort),
  };
}

function isInitialized(paths) {
  return fs.existsSync(path.join(paths.pgDataDir, "PG_VERSION"));
}

function pgCtl(paths, args) {
  return spawnSync(paths.pgCtl, args, {
    encoding: "utf8",
    windowsHide: true,
    env: pgEnv(paths),
  });
}

function isPostgresRunning(paths) {
  if (!isInitialized(paths)) return false;
  return pgCtl(paths, ["status", "-D", paths.pgDataDir]).status === 0;
}

function stopBundledPostgres(paths) {
  pgCtl(paths, ["stop", "-D", paths.pgDataDir, "-m", "fast", "-w"]);
}

function initCluster(paths, logger) {
  logger.info("Initializing PostgreSQL data directory...");
  // Trust local connections for single-user desktop installs.
  run(paths.initdb, [
    "-D",
    paths.pgDataDir,
    "-U",
    paths.pgUser,
    "-A",
    "trust",
    "--locale=C",
    "--encoding=UTF8",
  ]);

  const confPath = path.join(paths.pgDataDir, "postgresql.conf");
  let conf = fs.readFileSync(confPath, "utf8");
  if (!conf.includes("port =")) {
    conf += `\nport = ${paths.pgPort}\n`;
  } else {
    conf = conf.replace(/^#?port\s*=\s*.*$/m, `port = ${paths.pgPort}`);
  }
  conf = conf.replace(/^#?listen_addresses\s*=\s*.*$/m, "listen_addresses = '127.0.0.1'");
  fs.writeFileSync(confPath, conf);

  const hbaPath = path.join(paths.pgDataDir, "pg_hba.conf");
  fs.writeFileSync(
    hbaPath,
    [
      "# TYPE  DATABASE        USER            ADDRESS                 METHOD",
      "local   all             all                                     trust",
      "host    all             all             127.0.0.1/32            trust",
      "host    all             all             ::1/128                 trust",
      "",
    ].join("\n")
  );
}

function ensureDatabase(paths, logger) {
  const env = pgEnv(paths);
  const list = run(paths.psql, ["-U", paths.pgUser, "-d", "postgres", "-tAc",
    `SELECT 1 FROM pg_database WHERE datname='${paths.pgDatabase}'`], { env });
  if (!String(list.stdout || "").includes("1")) {
    logger.info(`Creating database ${paths.pgDatabase}...`);
    run(paths.createdb, ["-U", paths.pgUser, paths.pgDatabase], { env });
  }
}

/**
 * Start bundled Postgres. Returns a handle with stop().
 */
async function startPostgres(paths) {
  if (!paths.hasBundledPostgres) {
    throw new Error(
      "未找到内嵌 PostgreSQL。请先运行 desktop/scripts/prepare-windows-runtime 准备 runtime/pgsql。"
    );
  }

  const logger = createFileLogger(paths.pgShellLogFile);
  try {
    if (!isInitialized(paths)) {
      initCluster(paths, logger);
    }

    if (isPostgresRunning(paths)) {
      logger.info("Stopping leftover PostgreSQL from a previous run...");
      stopBundledPostgres(paths);
    }

    logger.info(`Starting PostgreSQL on port ${paths.pgPort}...`);
    const startResult = pgCtl(paths, [
      "start",
      "-D",
      paths.pgDataDir,
      "-l",
      paths.pgLogFile,
      "-o",
      `-p ${paths.pgPort}`,
      "-w",
    ]);

    if (startResult.status !== 0) {
      const detail = (startResult.stderr || startResult.stdout || "").trim();
      logger.info(`pg_ctl start status=${startResult.status}: ${detail}`);
      try {
        await waitForTcp("127.0.0.1", paths.pgPort, 5000);
      } catch {
        throw new Error(
          `PostgreSQL 启动失败（exit ${startResult.status}）。\n` +
            `数据库日志: ${paths.pgLogFile}\n` +
            `壳子日志: ${paths.pgShellLogFile}` +
            (detail ? `\n${detail}` : "")
        );
      }
    } else {
      await waitForTcp("127.0.0.1", paths.pgPort, 60000);
    }

    ensureDatabase(paths, logger);
    logger.info("PostgreSQL is ready.");
  } catch (err) {
    stopBundledPostgres(paths);
    logger.close();
    throw err;
  }

  return {
    stop() {
      stopBundledPostgres(paths);
      logger.close();
    },
  };
}

/**
 * Dev fallback: assume external Postgres already listening (docker / local).
 */
async function useExternalPostgres(paths) {
  await waitForTcp("127.0.0.1", paths.pgPort, 5000);
  return {
    stop() {
      // External DB is not owned by the shell.
    },
  };
}

module.exports = { startPostgres, useExternalPostgres };
