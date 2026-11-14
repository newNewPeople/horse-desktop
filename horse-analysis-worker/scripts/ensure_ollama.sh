#!/usr/bin/env bash
# Keep local Ollama up for MODEL_PROVIDER=local.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OLLAMA_BIN="${OLLAMA_BIN:-$ROOT/.local-bin/ollama}"
export HOME="${OLLAMA_HOME:-$ROOT/.local-bin/ollama-home}"
export OLLAMA_HOST="${OLLAMA_HOST:-127.0.0.1:11434}"
export PATH="$(dirname "$OLLAMA_BIN"):$PATH"
mkdir -p "$HOME"

if curl -sf --max-time 2 "http://${OLLAMA_HOST}/" >/dev/null; then
  echo "Ollama already running at http://${OLLAMA_HOST}"
  exit 0
fi

if [[ ! -x "$OLLAMA_BIN" ]]; then
  echo "Ollama binary not found at $OLLAMA_BIN" >&2
  exit 1
fi

echo "Starting Ollama at http://${OLLAMA_HOST} ..."
nohup "$OLLAMA_BIN" serve >>/tmp/ollama-serve.log 2>&1 &
for _ in $(seq 1 30); do
  if curl -sf --max-time 1 "http://${OLLAMA_HOST}/" >/dev/null; then
    echo "Ollama is up"
    exit 0
  fi
  sleep 0.5
done
echo "Ollama failed to start; see /tmp/ollama-serve.log" >&2
exit 1
