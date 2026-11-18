const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { createFileLogger } = require("./logger");
const { waitForHttp } = require("./wait");

function resolveNodeCommand(paths) {
  if (paths.hasBundledNode) {
    return { command: paths.nodeBin, argsPrefix: [], envExtra: {} };
  }
  // Packaged desktop: reuse Electron binary as Node (no separate Node install).
  if (paths.isPackaged) {
    return {
      command: process.execPath,
      argsPrefix: [],
      envExtra: { ELECTRON_RUN_AS_NODE: "1" },
    };
  }
  return { command: "node", argsPrefix: [], envExtra: {} };
}

async function startNextServer(paths, env) {
  const logger = createFileLogger(paths.nextLogFile);
  const entry = paths.serverEntry;

  if (!fs.existsSync(entry)) {
    throw new Error(
      `未找到 Next 服务入口 ${entry}。请先执行 pnpm build 再启动桌面壳。`
    );
  }

  const { command, argsPrefix, envExtra } = resolveNodeCommand(paths);
  const isStandalone =
    path.basename(entry) === "server.js" &&
    fs.existsSync(path.join(path.dirname(entry), "package.json"));
  const child = spawn(command, [...argsPrefix, entry], {
    // Standalone server resolves assets relative to its own directory.
    cwd: isStandalone ? path.dirname(entry) : paths.repoRoot,
    env: {
      ...env,
      ...envExtra,
      PORT: String(paths.nextPort),
      HOSTNAME: "127.0.0.1",
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.stdout.on("data", (d) => logger.childStdout(d));
  child.stderr.on("data", (d) => logger.childStderr(d));
  child.on("exit", (code, signal) => {
    logger.info(`Next exited code=${code} signal=${signal}`);
  });

  const url = `http://127.0.0.1:${paths.nextPort}`;
  try {
    await waitForHttp(url, 120000);
  } catch (err) {
    child.kill();
    throw err;
  }

  logger.info(`Next ready at ${url}`);
  return {
    child,
    url,
    stop() {
      if (!child.killed) {
        child.kill();
      }
      logger.close();
    },
  };
}

/**
 * Dev mode: run `pnpm tsx src/server.ts` from repo when dist is missing.
 */
async function startNextDev(paths, env) {
  const logger = createFileLogger(paths.nextLogFile);
  const tsxCli = path.join(paths.root, "node_modules", "tsx", "dist", "cli.mjs");
  const entry = path.join(paths.root, "src", "server.ts");
  const command = paths.hasBundledNode ? paths.nodeBin : "node";
  const child = spawn(command, [tsxCli, "watch", entry], {
    cwd: paths.root,
    env: {
      ...env,
      NODE_ENV: process.env.NODE_ENV || "development",
      PORT: String(paths.nextPort),
      HOSTNAME: "127.0.0.1",
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => logger.childStdout(d));
  child.stderr.on("data", (d) => logger.childStderr(d));

  const url = `http://127.0.0.1:${paths.nextPort}`;
  await waitForHttp(url, 180000);
  logger.info(`Next (dev) ready at ${url}`);
  return {
    child,
    url,
    stop() {
      if (!child.killed) child.kill();
      logger.close();
    },
  };
}

module.exports = { startNextServer, startNextDev };
