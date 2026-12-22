#!/usr/bin/env bash
# Builds, tests and uploads a release, then switches to it in one step.
#   deploy/deploy.sh            deploy
#   deploy/deploy.sh rollback   go back to the previous release
# Needs DEPLOY_HOST, DEPLOY_USER and DEPLOY_PATH in the environment. Nothing secret belongs in this file.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${DEPLOY_HOST:?Set DEPLOY_HOST, for example 203.0.113.7}"
: "${DEPLOY_USER:?Set DEPLOY_USER, for example deploy}"
: "${DEPLOY_PATH:?Set DEPLOY_PATH, for example /var/www/pariksha-path}"
KEEP="${DEPLOY_KEEP:-5}"
[[ "$DEPLOY_PATH" =~ ^/[A-Za-z0-9._/-]+$ && "$DEPLOY_PATH" != *..* && "$DEPLOY_PATH" != "/" ]] || { echo "DEPLOY_PATH must be a plain absolute path" >&2; exit 1; }
[[ "$KEEP" =~ ^[0-9]+$ && "$KEEP" -ge 2 ]] || { echo "DEPLOY_KEEP must be 2 or more" >&2; exit 1; }
TARGET="$DEPLOY_USER@$DEPLOY_HOST"

# Swaps the "current" link in one atomic rename, and remembers the old one as "previous".
SWITCH='
set -eu
cd "$1"; new="releases/$2"
[ -f "$new/index.html" ] || { echo "Release $2 is not there" >&2; exit 1; }
old=$(readlink current || true)
if [ -n "$old" ] && [ "$old" != "$new" ]; then ln -sfn "$old" previous.tmp; mv -Tf previous.tmp previous; fi
ln -sfn "$new" current.tmp; mv -Tf current.tmp current
echo "Live: $new"
'

if [[ "${1:-}" == rollback ]]; then
  PREVIOUS=$(ssh "$TARGET" "readlink '$DEPLOY_PATH/previous'") || { echo "No previous release to go back to" >&2; exit 1; }
  ssh "$TARGET" sh -s -- "$DEPLOY_PATH" "$(basename "$PREVIOUS")" <<<"$SWITCH"
  exit
fi
[[ $# -eq 0 ]] || { echo "Usage: deploy/deploy.sh [rollback]" >&2; exit 1; }

# A preview build shows unreviewed questions. Never let that setting leak into a release.
unset SHOW_UNREVIEWED
npm ci
npm run check
npm run build
npm run check:dist
npm run build:preview
npm run test:e2e

RELEASE="$(date -u +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD 2>/dev/null || echo local)"
ssh "$TARGET" "mkdir -p '$DEPLOY_PATH/releases/$RELEASE'"
# Readable by nginx. Set here because the rsync that comes with macOS has no --chmod.
chmod -R u=rwX,go=rX dist
rsync -az --delete dist/ "$TARGET:$DEPLOY_PATH/releases/$RELEASE/"
ssh "$TARGET" sh -s -- "$DEPLOY_PATH" "$RELEASE" <<<"$SWITCH"

# Remove old releases, but never the current or previous one.
ssh "$TARGET" sh -s -- "$DEPLOY_PATH" "$KEEP" <<'REMOTE'
set -eu
cd "$1/releases"
cur=$(basename "$(readlink ../current)"); prev=$(basename "$(readlink ../previous || echo none)")
ls -1 | grep -E '^[0-9]{8}-[0-9]{6}-[0-9a-z]+$' | sort -r | tail -n +"$(($2 + 1))" | while read -r r; do
  if [ "$r" != "$cur" ] && [ "$r" != "$prev" ]; then rm -rf -- "./$r"; fi
done
REMOTE
echo "Deployed $RELEASE. To undo: deploy/deploy.sh rollback"
