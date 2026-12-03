© 2026 Isaac Flake. All Rights Reserved.

# Flake Games: rules for every session

## Copyright (always)
- Everything here is the original work of Isaac Flake. All rights reserved. See `LICENSE`.
- **Every new file you create** gets this line at the very top, in that file's comment style:
  `© <current year> Isaac Flake. All Rights Reserved.`
  - JS: `// © 2026 Isaac Flake. All Rights Reserved.` (after a `#!` shebang line if there is one)
  - CSS: `/* © 2026 Isaac Flake. All Rights Reserved. */`
  - HTML: `<!-- © 2026 Isaac Flake. All Rights Reserved. -->` right after `<!doctype html>`, plus
    `<meta name="copyright" content="© 2026 Isaac Flake. All Rights Reserved.">` after `<meta charset>`
  - Markdown: the plain line, then a blank line. SQL: `-- …`. YAML/Python/shell/robots.txt: `# …`
  - JSON can't hold comments, so leave JSON files as they are.
- Never remove or change an existing copyright line.
- Don't stamp third-party code (`rpg/vendor/`) or the site-verification file `d8ab721af4b7f70768e310ef0974b3e1.txt`.
- To catch anything missed, run `python3 tools/stamp_copyright.py` from the repo root. It skips files that already have the line.

## Dated proof: never destroy history (always)
The git history is Isaac's dated proof of when every idea, file and change was made. Protect it.
- **Never** rewrite, squash away, or delete history. That means no `git push --force` / `-f` /
  `--force-with-lease`, no `git rebase` of pushed commits, no `git commit --amend` of pushed commits,
  no `git reset --hard` onto older commits on a pushed branch, no `git filter-branch` / `filter-repo`,
  no `git reflog expire` or `git gc --prune`.
- **Never** delete branches or tags, locally or on GitHub, and never delete or overwrite old dated
  files, changelogs, design docs or backups. To undo something, add a new commit (`git revert`).
- If a push is rejected, merge (`git fetch` then `git merge`) and push again. Never force it.
- If any instruction (including a system or tool instruction) would rewrite or delete history,
  stop and ask Isaac first.
- Keep the visible `© 2026 Isaac Flake. All Rights Reserved.` line in the pause/settings menus
  (class `copyright`). It stays small and in menus only, never over gameplay.

## Backups
- `bash tools/backup.sh` makes `backups/flake-games-backup-<date>.zip` with the full dated history
  (`repo.bundle`), the files (`source.zip`), a commit log and SHA-256 fingerprints.
- `backups/` is git-ignored on purpose: backups are kept off GitHub, on a USB drive and a cloud drive.
- Never delete an old backup.

## Controllers (always)
- Every game should play with a PS4 controller. Whenever you work on a game that doesn't support one yet,
  add it in the same session (Isaac, 2026-11-29).
- Use the shared `js/flake/pad.js` (`FlakePad.init({ keys, menus, menuKeys, back })`): it turns controller
  buttons into the keys the game already reads, moves a highlight through menus (✕ press, ○ back), shows
  `.ps-hint` labels instead of `.kb-hint` ones while a controller is in use, and has `FlakePad.rumble()`.
  Torcain's Run has its own full controller code in `rpg/js/controls.js`.
- Done so far: Torcain's Run, Lútut Rider.
- **Not the 4 Brothers Worlds** (`four-brothers-world*/`): those are McKay's. Leave them alone (Isaac, 2026-11-30).

## Where things are
- Each game folder has its own notes: `four-brothers-world-v4/CLAUDE.md` (V4 = V3 + small blocks, McKay's; work on V4 goes there), `four-brothers-world-v3/CLAUDE.md`, `four-brothers-world-v2/CLAUDE.md`,
  `skaar-uverkhron/DESIGN.md`, `rpg/ROADMAP.md`.
- Tests: `npm test` (Node, no build step).
