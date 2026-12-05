#!/bin/bash
set -euo pipefail

# Hiroo Studio V2 — Postiz fork doğrulama betiği (0 ağ, 0 DB, temiz çalışma ağacı)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -x "$ROOT/node_modules/.bin/tsc" ]; then
  echo "ERROR: node_modules/.bin/tsc bulunamadı. Önce 'pnpm install' çalıştır." >&2
  exit 1
fi

echo "→ Postiz backend: TypeScript typecheck"
NODE_OPTIONS="--max-old-space-size=4096" "$ROOT/node_modules/.bin/tsc" \
  -p apps/backend/tsconfig.json \
  --noImplicitAny false \
  --incremental false \
  --noEmit

echo "✓ Postiz verify tamam"
