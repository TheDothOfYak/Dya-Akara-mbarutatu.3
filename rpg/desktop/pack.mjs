// © 2026 Isaac Flake. All Rights Reserved.
/* gathers what the app needs out of the repository into rpg/desktop/game (run before building; made fresh each time) */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = path.join(here, 'game');
fs.rmSync(out, { recursive: true, force: true });
const list = ['index.html', 'LICENSE', 'js', 'css', 'img', ...fs.readdirSync(path.join(root, 'rpg')).filter(f => f !== 'desktop' && !f.startsWith('.')).map(f => 'rpg/' + f)];
for (const f of list) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
let n = 0, b = 0; for (const f of fs.readdirSync(out, { recursive: true, withFileTypes: true })) if (f.isFile()) { n++; b += fs.statSync(path.join(f.parentPath, f.name)).size; }
console.log(`packed ${n} files, ${(b / 1e6).toFixed(1)} MB`);
