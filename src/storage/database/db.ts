import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import path from "path";
import fs from "fs";
import * as schema from "./shared/schema";
import * as relations from "./shared/relations";

let pool: Pool | null = null;

function loadEnvFile() {
  try {
    const envPath = path.join(/* turbopackIgnore: true */ process.cwd(), ".env");
    if (!fs.existsSync(/* turbopackIgnore: true */ envPath)) return;
    const content = fs.readFileSync(/* turbopackIgnore: true */ envPath, "utf8");
    for (const line of content.split("\n")) {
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
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // ignore
  }
}

export function getDatabaseUrl(): string {
  loadEnvFile();
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Start local Postgres and set DATABASE_URL=postgresql://horse:horse@127.0.0.1:5432/horse_local"
    );
  }
  return url;
}

export function getDb() {
  if (!pool) {
    pool = new Pool({ connectionString: getDatabaseUrl() });
  }
  return drizzle(pool, { schema: { ...schema, ...relations } });
}

export type Db = ReturnType<typeof getDb>;
