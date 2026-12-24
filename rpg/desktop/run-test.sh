# © 2026 Isaac Flake. All Rights Reserved.
# runs the app on a machine with no screen and takes a picture of it: bash run-test.sh out.png [seconds]
OUT=$1; S=${2:-50}
D=$(mktemp -d)
TORCAIN_WINDOW=1 setsid xvfb-run -a -s "-screen 0 1280x760x24" node_modules/electron/dist/electron . --no-sandbox --user-data-dir="$D" --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --remote-debugging-port=9333 > app.log 2>&1 &
PID=$!
node shoot.cjs "$OUT" "$S"
kill -- -$PID 2>/dev/null   # the whole group this script started: the screen and the app
grep -v "dbus\|gpu\|ERROR:" app.log | tail -5
