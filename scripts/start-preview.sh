#!/bin/sh
# ──────────────────────────────────────────────────────────────
# ROBOTICS ECOSYSTEM — local preview launcher (macOS / Linux)
# ──────────────────────────────────────────────────────────────
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1 && ! command -v python >/dev/null 2>&1; then
  echo "Python was not found on PATH."
  echo "Install Python 3 from https://www.python.org/downloads/"
  exit 1
fi
if command -v python3 >/dev/null 2>&1; then PY=python3; else PY=python; fi
nohup "$PY" "serve-preview.py" >/dev/null 2>&1 &
sleep 1
if command -v open >/dev/null 2>&1; then open "http://127.0.0.1:8765/functions/v1/site/"
elif command -v xdg-open >/dev/null 2>&1; then xdg-open "http://127.0.0.1:8765/functions/v1/site/"
elif command -v start >/dev/null 2>&1; then start "http://127.0.0.1:8765/functions/v1/site/"
fi
echo "Preview is running at http://127.0.0.1:8765/functions/v1/site/"
