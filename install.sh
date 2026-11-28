#!/usr/bin/env sh
# Beautiful_OpenCode installer for macOS and Linux.
#   ./install.sh               install or update
#   ./install.sh --uninstall   remove (add --purge to drop the Context Studio cache)
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18+ is required."
  if [ "$(uname)" = "Darwin" ]; then
    echo "  Install it with Homebrew:  brew install node"
    echo "  or download it from https://nodejs.org"
  fi
  exit 1
fi

case "${1:-}" in
  --uninstall) shift; exec node uninstall.mjs "$@" ;;
  *) node install.mjs "$@" && node verify.mjs ;;
esac
