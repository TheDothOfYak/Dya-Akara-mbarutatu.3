#!/bin/bash
# © 2026 Isaac Flake. All Rights Reserved.
# Builds four-brothers-world-v4/ (McKay 2026-12-02: "add small blocks and all features after that to a new mode called v4")
# from a branch's four-brothers-world-v3/ (default: v3-small-blocks). V4 has its own saves (rw4_ keys, fbw4: account rows,
# its own rooms), every world has small blocks (window.__v4), version 4.x. Run from the repo root on main:
#   bash tools/make_v4.sh [branch]
# After the first build, V4 work happens straight in four-brothers-world-v4/ (this script would overwrite it).
set -e
BR=${1:-v3-small-blocks}
OUT=four-brothers-world-v4
TMP=$(mktemp -d)
git archive "$BR" four-brothers-world-v3 | tar -x -C "$TMP"
rm -rf "$TMP/four-brothers-world-v3/art-wip"
mkdir -p "$OUT"
cp -a "$TMP/four-brothers-world-v3/." "$OUT/"
rm -rf "$TMP"
cd "$OUT"
python3 - <<'PY'
import glob, re
for q in glob.glob('*.js'):
    t = open(q).read(); t2 = t.replace('rw3_', 'rw4_')
    if q == 'v3s1.js': t2 = re.sub(r"RW\.VERSION = '3\.[0-9.]+';", "RW.VERSION = '4.0.0';", t2)
    if t2 != t: open(q, 'w').write(t2)
p = 'index.html'; s = open(p).read()
s = s.replace('rw3_', 'rw4_')
for a, b in [("'fbw3:'", "'fbw4:'"), ("'fbw3-cloud'", "'fbw4-cloud'"), ("'fourbrothersworlds3-'", "'fourbrothersworlds4-'"), ("'fbw3-room-'", "'fbw4-room-'"),
             ('four-brothers-world-v3/"', 'four-brothers-world-v4/"'), ('The 4 Brothers Worlds V3', 'The 4 Brothers Worlds V4'), ('<div id="version">V3 (built on V2)</div>', '<div id="version">V4 (small blocks)</div>')]: s = s.replace(a, b)
s = s.replace('<script src="v2.js', '<script>window.__v4 = true; /* V4: every world has small blocks (v3s57) */</script>\n<script src="v2.js', 1)
open(p, 'w').write(s)
PY
echo "built $OUT from $BR"; grep -c "rw3_\|'fbw3:'" index.html ./*.js | grep -v ":0" || true
