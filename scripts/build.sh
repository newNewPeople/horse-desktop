#!/bin/bash
set -Eeuo pipefail

PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"

cd "${PROJECT_ROOT}"

if [ "${CI:-}" = "true" ] && [ -d node_modules ]; then
  echo "Skipping dependency install in CI; workflow already ran pnpm install."
else
  echo "Installing dependencies..."
  pnpm install --prefer-frozen-lockfile --prefer-offline --loglevel debug --reporter=append-only
fi

echo "Building the Next.js project..."
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "Bundling db-migrate for desktop packaging..."
pnpm tsup --config desktop/tsup.db-migrate.config.ts
if grep -E 'require\(["'\'']drizzle-orm|require\(["'\'']pg["'\'']\)' dist/db-migrate.js >/dev/null; then
  echo "db-migrate.js still requires external drizzle-orm/pg; bundle is incomplete."
  exit 1
fi

echo "Preparing Next standalone assets for desktop..."
node desktop/scripts/prepare-pack.js || true

echo "Build completed successfully!"
