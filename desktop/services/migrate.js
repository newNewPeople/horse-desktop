const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

/**
 * Run drizzle migrations via the repo script (tsx) or a packaged migrate bundle.
 */
function runMigrations(paths, env) {
  const migrateEnv = {
    ...env,
    MIGRATIONS_FOLDER: paths.drizzleDir,
  };
  const migrateScript = path.join(paths.repoRoot, "scripts", "db-migrate.ts");
  const tsxCli = path.join(
    paths.repoRoot,
    "node_modules",
    "tsx",
    "dist",
    "cli.mjs"
  );

  function nodeCmd() {
    if (paths.hasBundledNode) {
      return { command: paths.nodeBin, envExtra: {} };
    }
    if (paths.isPackaged) {
      return {
        command: process.execPath,
        envExtra: { ELECTRON_RUN_AS_NODE: "1" },
      };
    }
    return { command: "node", envExtra: {} };
  }

  if (fs.existsSync(migrateScript) && fs.existsSync(tsxCli)) {
    const { command, envExtra } = nodeCmd();
    const result = spawnSync(command, [tsxCli, migrateScript], {
      cwd: paths.repoRoot,
      env: { ...migrateEnv, ...envExtra },
      encoding: "utf8",
      windowsHide: true,
    });
    if (result.status !== 0) {
      throw new Error(
        `数据库迁移失败: ${(result.stderr || result.stdout || "").trim()}`
      );
    }
    return;
  }

  // Packaged: prebuilt migrate next to resources or inside app
  const candidates = [
    path.join(paths.repoRoot, "dist", "db-migrate.js"),
    path.join(paths.root, "db-migrate.js"),
  ];
  for (const migrateCjs of candidates) {
    if (!fs.existsSync(migrateCjs)) continue;
    const { command, envExtra } = nodeCmd();
    const result = spawnSync(command, [migrateCjs], {
      cwd: paths.repoRoot,
      env: { ...migrateEnv, ...envExtra },
      encoding: "utf8",
      windowsHide: true,
    });
    if (result.status !== 0) {
      throw new Error(
        `数据库迁移失败: ${(result.stderr || result.stdout || "").trim()}`
      );
    }
    return;
  }

  throw new Error("找不到迁移脚本（scripts/db-migrate.ts 或 dist/db-migrate.js）");
}

module.exports = { runMigrations };
