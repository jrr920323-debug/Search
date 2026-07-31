#!/usr/bin/env bash
# OmniSearch launcher for Termux (Android)
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Installing it now..."
  pkg update -y && pkg install -y nodejs || {
    echo "Could not install Node.js automatically. Run: pkg install nodejs"; exit 1; }
fi

if [ ! -d node_modules ]; then
  echo "Dependencies missing — installing..."
  npm install --omit=dev || exit 1
fi

PORT="${PORT:-3000}"
echo
echo "  Starting OmniSearch on port $PORT"
echo "  Open your browser to:  http://localhost:$PORT"
echo "  Press Ctrl+C to stop."
echo
PORT="$PORT" exec node server/index.js
