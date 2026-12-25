import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import path from "path";
import fs from "fs";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

async function main() {
  loadEnv();
  const url =
    process.env.DATABASE_URL ||
    "postgresql://horse:horse@127.0.0.1:5432/horse_local";
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);
  const migrationsFolder =
    process.env.MIGRATIONS_FOLDER || path.resolve(process.cwd(), "drizzle");
  console.log(`Migrating ${url} from ${migrationsFolder}`);
  await migrate(db, { migrationsFolder });

  // Seed default settings row
  await pool.query(`
    INSERT INTO app_settings (id, llm_provider, llm_model, llm_temperature)
    VALUES ('default', 'doubao', 'doubao-seed-2-0-pro-260215', 0.3)
    ON CONFLICT (id) DO NOTHING
  `);

  console.log("Migration complete");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
