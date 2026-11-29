// © 2026 Isaac Flake. All Rights Reserved.
// Screenshots one of the preview pages here: NODE_PATH=$(npm root -g) node shot.js gk.html out.png [w] [h]
const { chromium } = require('playwright');
(async()=>{const [,, page, out, w, h] = process.argv; const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:+w||1500,height:+h||560}});
const errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.goto('file://'+require('path').resolve(page));await p.waitForTimeout(400);await p.screenshot({path:out});await b.close();if(errs.length)console.log(errs.join('\n'));})();
