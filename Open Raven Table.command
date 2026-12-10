#!/bin/bash
# Double-click this file in Finder. macOS opens it in Terminal.
set -u
set -o pipefail

RAVEN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 1
RAVEN_URL="http://127.0.0.1:5178"
RAVEN_SERVER_PID=""

fail() {
  printf '\nRaven Table could not start: %s\n' "$1" >&2
  if [ -t 0 ]; then read -r -p "Press Return to close this window. " _raven_reply; fi
  exit 1
}

# Stop only the process tree started by this launcher, never an existing server.
stop_tree() {
  local raven_pid="$1" raven_child
  for raven_child in $(pgrep -P "$raven_pid" 2>/dev/null || true); do
    stop_tree "$raven_child"
  done
  kill -TERM "$raven_pid" 2>/dev/null || true
}

cleanup() {
  if [ -n "$RAVEN_SERVER_PID" ]; then
    stop_tree "$RAVEN_SERVER_PID"
    wait "$RAVEN_SERVER_PID" 2>/dev/null || true
    RAVEN_SERVER_PID=""
  fi
}
trap cleanup EXIT
trap 'exit 0' HUP INT TERM

# Suppress browser opening only when running automated launcher checks.
open_raven() {
  if [ "${RAVEN_NO_BROWSER:-0}" = "1" ]; then return 0; fi
  /usr/bin/open "$RAVEN_URL"
}

is_raven_running() {
  local raven_page raven_icon raven_expected_icon
  raven_page="$(/usr/bin/curl --fail --silent --max-time 2 "$RAVEN_URL/" 2>/dev/null)" || return 1
  case "$raven_page" in *'<title>Raven Table'*) ;; *) return 1 ;; esac
  raven_icon="$(/usr/bin/curl --fail --silent --max-time 2 "$RAVEN_URL/favicon.svg" 2>/dev/null)" || return 1
  raven_expected_icon="$(cat "$RAVEN_DIR/public/favicon.svg")" || return 1
  [ "$raven_icon" = "$raven_expected_icon" ]
}

cd "$RAVEN_DIR" || fail "The project folder is unavailable."
printf '\nRaven Table — poker practice\n\n'

if is_raven_running; then
  printf 'Raven Table is already running. Opening your table...\n'
  open_raven || fail "Open $RAVEN_URL in your browser."
  exit 0
fi

if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:5178 -sTCP:LISTEN >/dev/null 2>&1; then
  fail "Another application is using port 5178. Close that application, then double-click this launcher again. No existing process has been stopped."
fi

node_is_compatible() {
  [ -x "$1" ] || return 1
  "$1" -e 'const [major,minor]=process.versions.node.split(".").map(Number); process.exit(major>22 || (major===22 && minor>=13) ? 0 : 1)' >/dev/null 2>&1
}

RAVEN_NODE=""
RAVEN_PATH_NODE="$(command -v node 2>/dev/null || true)"
for raven_candidate in "$RAVEN_PATH_NODE" /opt/homebrew/bin/node /usr/local/bin/node "$HOME"/.nvm/versions/node/*/bin/node; do
  if node_is_compatible "$raven_candidate"; then RAVEN_NODE="$raven_candidate"; break; fi
done
[ -n "$RAVEN_NODE" ] || fail "Node.js 22.13 or newer is needed. Install the current Node.js LTS from https://nodejs.org, then open this file again."
export PATH="$(dirname "$RAVEN_NODE"):/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v npm >/dev/null 2>&1 || fail "npm is missing. Reinstall Node.js LTS from https://nodejs.org."

if [ ! -d node_modules ]; then
  printf 'Installing the app dependencies. This first step needs an internet connection.\n'
  npm ci || fail "Dependency installation failed. Check your internet connection and try again."
fi
if [ ! -f dist/index.html ]; then
  printf 'Building Raven Table...\n'
  npm run build || fail "The build failed. The error is shown above."
fi

printf 'Starting your table at %s\n' "$RAVEN_URL"
printf 'Keep this Terminal window open while you play. Close it, or press Control-C, to stop the local server.\n\n'
npm run preview -- --strictPort &
RAVEN_SERVER_PID=$!

raven_ready=0
for ((raven_attempt=0; raven_attempt<60; raven_attempt++)); do
  if is_raven_running; then raven_ready=1; break; fi
  if ! kill -0 "$RAVEN_SERVER_PID" 2>/dev/null; then
    fail "The local server stopped. Check the error above; port 5178 may be in use."
  fi
  sleep 0.25
done
[ "$raven_ready" -eq 1 ] || fail "The server did not become ready. Check the messages above and try again."
open_raven || printf '\nOpen %s in your browser.\n' "$RAVEN_URL"
if wait "$RAVEN_SERVER_PID"; then
  RAVEN_SERVER_PID=""
else
  fail "The local server exited unexpectedly. The error is shown above."
fi
