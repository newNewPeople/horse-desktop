import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["scripts/db-migrate.ts"],
  format: ["cjs"],
  platform: "node",
  target: "node20",
  outDir: "dist",
  splitting: false,
  minify: false,
  // tsup always marks package.json dependencies as external unless noExternal matches.
  skipNodeModulesBundle: false,
  noExternal: [/^drizzle-orm($|\/)/, /^pg($|\/)/],
  external: ["pg-native"],
  clean: false,
  dts: false,
});
