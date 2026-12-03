#!/usr/bin/env bash
# Spins up a boat.dev sandbox running koding-testapp and prints a preview URL to open in your browser.
#
# The sandbox's environment clones github.com/trondhindenes/koding-testapp (main) into
# /home/user/koding-testapp. This script builds the app there, starts the backend and
# `vite preview`, and hosts the preview port on an HTTPS URL.
#
# Usage: scripts/boat-preview.sh [options]
#   --branch NAME        Preview this branch instead of main.
#   --local              Preview your local working copy (tracked and unignored files) instead.
#   --posts-folder PATH  Posts Folder, relative to the repo root. Default: e2e/fixtures/posts.
#   --hours N            Stop the sandbox after N hours. Default: 1.
#   --public             Make the URL public. Default: private, with an access token in the URL.
#   --type SIZE          Sandbox size: small, default, large. Default: small.
#   -h, --help           Show this help.
#
# Needs the boat CLI, signed in (`boat onboard`), and jq.

set -euo pipefail

BRANCH=""
LOCAL=false
POSTS_FOLDER="e2e/fixtures/posts"
HOURS=1
ACCESS="--private"
TYPE="small"

usage() { sed -n '2,/^$/p' "$0" | sed 's/^# \{0,1\}//'; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch) BRANCH="$2"; shift 2 ;;
    --local) LOCAL=true; shift ;;
    --posts-folder) POSTS_FOLDER="$2"; shift 2 ;;
    --hours) HOURS="$2"; shift 2 ;;
    --public) ACCESS="--public"; shift ;;
    --type) TYPE="$2"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

if [[ "$LOCAL" == true && -n "$BRANCH" ]]; then
  echo "Use either --local or --branch, not both." >&2
  exit 2
fi

# In an interactive shell `boat` may be a shell function; scripts need the binary itself.
BOAT="$(command -v boat || true)"
[[ -x "$BOAT" ]] || BOAT="$HOME/.ascii/bin/boat"
if [[ ! -x "$BOAT" ]]; then
  echo "The boat CLI isn't installed. See https://docs.boat.dev." >&2
  exit 1
fi
command -v jq >/dev/null || { echo "jq is needed: brew install jq" >&2; exit 1; }

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_PORT=3000
PREVIEW_PORT=4173

if [[ "$LOCAL" == true ]]; then
  APP_DIR="/home/user/koding-testapp-local"
else
  APP_DIR="/home/user/koding-testapp"
fi

step() { printf '\n==> %s\n' "$*"; }

# Runs a shell command in the app folder on the sandbox and prints its output as it comes.
# Long builds need more than boat's default 30 second timeout. The exit code is the command's.
on_sandbox() {
  "$BOAT" exec "$SANDBOX" --timeout "${TIMEOUT:-600}" --stream --json "cd $APP_DIR && $1" |
    jq -rj --unbuffered 'select(.type == "stdout" or .type == "stderr") | .data'
}

step "Creating a $TYPE sandbox that stops after $HOURS h"
SANDBOX="$(
  "$BOAT" new --json --name koding-testapp-preview --type "$TYPE" --ttl $((HOURS * 3600)) |
    jq -r 'select(.event == "ready") | .id'
)"
if [[ -z "$SANDBOX" ]]; then
  echo "Creating the sandbox failed." >&2
  exit 1
fi
echo "Sandbox: $SANDBOX"

# If anything below fails, say how to clean up instead of leaving a sandbox running unnoticed.
trap 'echo >&2; echo "Something failed. Delete the sandbox with: boat delete $SANDBOX" >&2' ERR

if [[ "$LOCAL" == true ]]; then
  step "Copying your working copy to $APP_DIR"
  "$BOAT" push "$SANDBOX" "$REPO_ROOT" --to "$APP_DIR" --json >/dev/null
elif [[ -n "$BRANCH" ]]; then
  step "Checking out $BRANCH"
  on_sandbox "git fetch origin '$BRANCH' && git checkout '$BRANCH'"
fi

step "Installing and building"
on_sandbox "node --version && npm ci --no-audit --no-fund && npm run build"

step "Starting the backend and the preview server"
"$BOAT" exec "$SANDBOX" --detach \
  "cd $APP_DIR && POSTS_FOLDER='$POSTS_FOLDER' PORT=$BACKEND_PORT npm run start -w @koding/backend" >/dev/null
# Vite only answers requests for localhost unless told otherwise. This variable adds the boat
# preview hostnames without touching vite.config.ts, so any commit can be previewed. It is how
# Vite lets hosting tools add hostnames; `vite preview` falls back to the server's allowed hosts.
"$BOAT" exec "$SANDBOX" --detach \
  "cd $APP_DIR && __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.on.boat.dev BACKEND_URL=http://localhost:$BACKEND_PORT npm run preview -w @koding/frontend -- --host 0.0.0.0 --port $PREVIEW_PORT --strictPort" >/dev/null

# Wait until the preview server answers and passes /api through to the backend.
TIMEOUT=90 on_sandbox "for i in \$(seq 1 60); do curl -sf localhost:$PREVIEW_PORT/api/posts >/dev/null && exit 0; sleep 1; done; echo 'The app did not start. Logs: ls ~/.ascii/processes/' >&2; exit 1" >/dev/null

step "Hosting the preview"
URL="$("$BOAT" host "$SANDBOX" "$PREVIEW_PORT" "$ACCESS" --title koding-testapp --json | jq -r .url)"

trap - ERR
cat <<EOF

koding-testapp is running. Open:

  $URL

The sandbox stops by itself after $HOURS h. Until then:
  boat extend $SANDBOX --hours N   keep it running N more hours
  boat ssh $SANDBOX                look around (logs are in ~/.ascii/processes/)
  boat delete $SANDBOX             delete it now
EOF
