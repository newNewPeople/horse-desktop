#!/usr/bin/env bash
# Install Ollama (if missing), pull qwen2.5vl:7b, and smoke-test the API.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOCAL_BIN="$ROOT/.local-bin"
export PATH="$LOCAL_BIN:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"

# Prefer project-local binary if present (extracted from ollama-darwin.tgz)
if [[ -x "$LOCAL_BIN/ollama" ]]; then
  export HOME="${OLLAMA_HOME_OVERRIDE:-$LOCAL_BIN/ollama-home}"
  mkdir -p "$HOME"
fi

if ! command -v ollama >/dev/null 2>&1; then
  echo "Ollama not found. Installing via official script / Homebrew..."
  if command -v brew >/dev/null 2>&1; then
    brew install ollama || true
  fi
  if ! command -v ollama >/dev/null 2>&1; then
    echo "Please install from https://ollama.com/download then re-run this script."
    exit 1
  fi
fi

echo "Starting ollama serve (if not already running)..."
if ! curl -sf http://127.0.0.1:11434/ >/dev/null 2>&1; then
  ollama serve >/tmp/ollama-serve.log 2>&1 &
  sleep 2
fi

echo "Pulling qwen2.5vl:7b (several GB, may take a while)..."
ollama pull qwen2.5vl:7b

echo "Smoke test: list models"
ollama list

echo "Done. Set horse-analysis-worker/.env:"
echo "  MODEL_PROVIDER=local"
echo "  LOCAL_LLM_BASE=http://127.0.0.1:11434/v1"
echo "  LOCAL_LLM_MODEL=qwen2.5vl:7b"
echo "  FRAME_EXTRACT_COUNT=8"
