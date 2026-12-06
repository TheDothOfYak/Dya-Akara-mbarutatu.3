#!/usr/bin/env bash
# Dya'Akara VR: set up and run on macOS or Linux.
#   bash setup.sh            set up (or update) and play
#   bash setup.sh edit       open in the Godot editor
#   bash setup.sh play ARGS  play, passing ARGS to the game (e.g. --start_resources=40)
set -euo pipefail
REPO="https://github.com/TheDothOfYak/Dya-Akara-mbarutatu.3"
BRANCH="claude/new-session-xn6udb"
GV="4.3-stable"
ROOT="${DYA_HOME:-$HOME/DyaAkaraVR}"
MODE="${1:-play}"; shift || true
mkdir -p "$ROOT/godot"
cd "$ROOT"

say() { printf '\n== %s\n' "$*"; }
OS="$(uname -s)"
if [ "$OS" = "Darwin" ]; then
  APP="$ROOT/godot/Godot.app"
  BIN="$APP/Contents/MacOS/Godot"
  ZIP="Godot_v${GV}_macos.universal.zip"
else
  ARCH="$(uname -m)"; case "$ARCH" in aarch64|arm64) A="arm64";; *) A="x86_64";; esac
  BIN="$ROOT/godot/Godot_v${GV}_linux.${A}"
  ZIP="Godot_v${GV}_linux.${A}.zip"
fi

if [ ! -x "$BIN" ]; then
  say "Downloading Godot ${GV}"
  curl -fL --progress-bar -o "godot/$ZIP" "https://github.com/godotengine/godot/releases/download/${GV}/${ZIP}"
  (cd godot && unzip -oq "$ZIP" && rm -f "$ZIP")
  [ "$OS" = "Darwin" ] && xattr -dr com.apple.quarantine "$APP" 2>/dev/null || true
  chmod +x "$BIN"
fi

say "Getting the game (branch $BRANCH)"
if command -v git >/dev/null 2>&1; then
  if [ -d game/.git ]; then
    git -C game fetch --depth 1 origin "$BRANCH" && git -C game checkout -q -B "$BRANCH" FETCH_HEAD
  else
    rm -rf game
    git clone --depth 1 --branch "$BRANCH" "$REPO.git" game
  fi
else
  rm -rf game game.zip
  curl -fL --progress-bar -o game.zip "$REPO/archive/refs/heads/$BRANCH.zip"
  unzip -q game.zip && rm game.zip
  mv Dya-Akara-mbarutatu.3-* game
fi

cd game/vr
if [ ! -d .godot ]; then
  say "Preparing the project (first time only, about a minute)"
  "$BIN" --headless --path . --import >/dev/null 2>&1 || true
fi

if [ "$MODE" = "edit" ]; then
  say "Opening the Godot editor"
  exec "$BIN" --path . -e
fi
say "Starting the match. Click the window, then see vr/setup/README.md for the controls."
exec "$BIN" --path . -- "$@"
