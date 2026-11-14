#!/usr/bin/env bash
# Run analysis worker on host so LOCAL_LLM_BASE=http://127.0.0.1:11434/v1 works.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "Missing .env — copy from .env.example first"
  exit 1
fi

bash "$(dirname "$0")/ensure_ollama.sh"

if [[ -d .venv ]]; then
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi

# Avoid corporate/Cursor proxies hijacking localhost LLM calls
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy || true
export NO_PROXY="127.0.0.1,localhost,::1"
export no_proxy="$NO_PROXY"

export PYTHONPATH=.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --reload
