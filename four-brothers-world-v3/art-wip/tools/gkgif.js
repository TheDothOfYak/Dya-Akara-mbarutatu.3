// © 2026 Isaac Flake. All Rights Reserved.
// The Gravekeeper GIF (idle, halo attack, chains snapping): NODE_PATH=$(npm root -g) node gkgif.js  -> gravekeeper.gif here
const { chromium } = require('playwright'); const fs=require('fs'); const {execSync}=require('child_process');
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:640,height:700}});
const errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.goto('file://'+process.cwd()+'/gkanim.html');await p.waitForTimeout(300);
fs.rmSync('fr_gk',{recursive:true,force:true});fs.mkdirSync('fr_gk');
for(let n=0;n<90;n++){await p.evaluate(n=>window.draw(n),n);await p.locator('#a').screenshot({path:`fr_gk/${String(n).padStart(3,'0')}.png`});}
execSync(`ffmpeg -y -loglevel error -framerate 12 -i fr_gk/%03d.png -vf "split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=none" -loop 0 gravekeeper.gif`);
await b.close();console.log(errs.join('\n')||'ok');})();
