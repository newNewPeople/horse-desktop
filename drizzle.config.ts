import { defineConfig } from "drizzle-kit";
import path from "path";

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgresql://horse:horse@127.0.0.1:5432/horse_local";

export default defineConfig({
  schema: path.resolve(__dirname, "src/storage/database/shared/schema.ts"),
  out: path.resolve(__dirname, "drizzle"),
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
