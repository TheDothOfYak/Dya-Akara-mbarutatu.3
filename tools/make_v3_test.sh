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
rsync -a --delete --exclude art-wip --exclude CLAUDE.md --exclude CHANGELOG.md --exclude README.md "$TMP/four-brothers-world-v3/" "$OUT/"
rm -rf "$TMP"
cd "$OUT"
sed -i -e "s/'rw3_'/'rw3t_'/g" -e "s/'rw3_' + k/'rw3t_' + k/g" -e "s/startsWith('rw3_')/startsWith('rw3t_')/g" -e "s/\^rw3_(/^rw3t_(/g" \
  -e "s/'rw3_save_rock'/'rw3t_save_rock'/g" -e "s/cloud.rw3_save_rock/cloud.rw3t_save_rock/g" -e "s/'rw3_save_backup_before-account'/'rw3t_save_backup_before-account'/g" \
  -e "s/k !== 'rw3_binds' \&\& k !== 'rw3_settings'/k !== 'rw3t_binds' \&\& k !== 'rw3t_settings'/g" -e "s/startsWith('rw3_save')/startsWith('rw3t_save')/g" -e "s/? 'rw3_' + k.slice(3)/? 'rw3t_' + k.slice(3)/g" \
  -e "s/'fbw3:'/'fbw3t:'/g" -e "s/'fbw3-cloud'/'fbw3t-cloud'/g" -e "s/'fourbrothersworlds3-'/'fourbrothersworlds3t-'/g" -e "s/'fbw3-room-'/'fbw3t-room-'/g" \
  -e 's#<meta charset="utf-8">#<meta charset="utf-8">\n<meta name="robots" content="noindex">#' \
  -e 's#four-brothers-world-v3/"#four-brothers-world-v3-test/"#g' index.html
# a small TEST COPY tag in the corner
sed -i 's#</body>#<div style="position:fixed;left:6px;bottom:4px;z-index:50;font:11px monospace;color:#ffd84a;background:rgba(0,0,0,.6);padding:1px 5px;pointer-events:none">TEST COPY (own saves)</div>\n</body>#' index.html
echo "built $OUT from $BR"; grep -c "rw3_" index.html || true
