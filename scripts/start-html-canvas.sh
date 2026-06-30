#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_DIR="${HTML_CANVAS_PROJECT_DIR:-${1:-$PWD}}"
PORT="${HTML_CANVAS_PORT:-43231}"

export HTML_CANVAS_PROJECT_DIR="$PROJECT_DIR"
export HTML_CANVAS_PORT="$PORT"

cd "$ROOT_DIR"
if [ ! -d node_modules ] || [ ! -x node_modules/.bin/vite ]; then
  npm install
fi

echo "HTML Canvas: http://127.0.0.1:${PORT}/"
echo "HTML Canvas project: ${HTML_CANVAS_PROJECT_DIR}"
exec npm run dev -- --host 127.0.0.1 --port "$PORT" --strictPort
