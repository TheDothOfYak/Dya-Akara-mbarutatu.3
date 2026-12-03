#!/bin/bash
# © 2026 Isaac Flake. All Rights Reserved.
# Builds four-brothers-world-v3-test/ from a branch's four-brothers-world-v3/ (default: v3-small-blocks), with its own saves
# (rw3t_ keys, fbw3t: account rows, its own rooms) so trying it can never touch real V3 worlds. Run from the repo root on main:
#   bash tools/make_v3_test.sh [branch]
set -e
BR=${1:-v3-small-blocks}
OUT=four-brothers-world-v3-test
TMP=$(mktemp -d)
git archive "$BR" four-brothers-world-v3 | tar -x -C "$TMP"
mkdir -p "$OUT"
rm -rf "$TMP/four-brothers-world-v3/art-wip" "$TMP/four-brothers-world-v3/CLAUDE.md" "$TMP/four-brothers-world-v3/CHANGELOG.md" "$TMP/four-brothers-world-v3/README.md"
cp -a "$TMP/four-brothers-world-v3/." "$OUT/"
rm -rf "$TMP"
cd "$OUT"
python3 - <<'PY'
import re
import glob
for q in glob.glob('*.js'):   # the modules' own save keys too (v3s14 lists and removes keys)
    t = open(q).read()
    if 'rw3_' in t: open(q, 'w').write(t.replace('rw3_', 'rw3t_'))
p = 'index.html'; s = open(p).read()
s = s.replace("rw3_", "rw3t_")   # every save key (browser, cloud and save files)
for a, b in [("'fbw3:'", "'fbw3t:'"), ("'fbw3-cloud'", "'fbw3t-cloud'"), ("'fourbrothersworlds3-'", "'fourbrothersworlds3t-'"), ("'fbw3-room-'", "'fbw3t-room-'"),
             ('four-brothers-world-v3/"', 'four-brothers-world-v3-test/"')]: s = s.replace(a, b)
s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">', 1)
s = s.replace('</body>', '<div style="position:fixed;left:6px;bottom:4px;z-index:50;font:11px monospace;color:#ffd84a;background:rgba(0,0,0,.6);padding:1px 5px;pointer-events:none">TEST COPY (own saves)</div>\n</body>', 1)
open(p, 'w').write(s)
PY
echo "built $OUT from $BR"; grep -c "rw3_" index.html || true; grep -c "rw3_" ./*.js | grep -v ":0" || true
