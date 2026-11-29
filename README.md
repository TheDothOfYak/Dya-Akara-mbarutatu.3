© 2026 Isaac Flake. All Rights Reserved.

# FLAKE GAMES
### Dya'Akara · Torcain's Run · The 4 Brothers Worlds · Skaar Uverkhron · Little Dungeon · Punk Races · Stryx Pilot · Lútut Rider

**▶ Play now: [dyaakara-yak.web.app](https://dyaakara-yak.web.app)**

Every game in this repo, behind one home page and one account. Zero dependencies, no build step — pure HTML/CSS/JavaScript.

## The home page and the one account

`index.html` is the **Flake Games** home page: the whole Pia'don system turning behind a carousel of the games (each slide has a real screenshot from the game in `img/previews/`, and the sky drifts to that game's corner of the system), the Admin Panel's announcements, and a **Mini Games** corner. From there:

| Game | Page |
|---|---|
| Dya'Akara (the token game) | `dya-akara.html` |
| Torcain's Run (3D RPG) | `rpg/index.html` |
| The 4 Brothers Worlds (2D platformer) | `four-brothers-world/index.html` |
| Skaar Uverkhron (turn-based strategy) | `skaar-uverkhron/index.html` |
| Little Dungeon (mini game, once Legends of Pia'don) | `mini-games/little-dungeon/index.html` |
| Punk Races (mini game) | `mini-games/punk-races/index.html` |
| Stryx Pilot (mini game) | `mini-games/stryx-pilot/index.html` |
| Lútut Rider (mini game) | `mini-games/lutut-rider/index.html` |

**One account for everything.** You sign in (or create an account) once, on the home page; every main game picks that up, and every game has a way back to the home page. **Mini games need no account:** a guest plays straight away (Little Dungeon keeps a guest's run in the browser and pays no gold); a guest who signs in later carries their run in progress onto the account. The account *is* the old Dya'Akara account (the same `dya_accounts` row, email and password), so nobody had to make a new one. Opening a main game while signed out sends you to the home page to sign in, then straight back. Code: `js/flake/account.js`.

- **Saves live on the account**, always online: Dya'Akara and Little Dungeon on the account row, Torcain's Run in `dya_config` `rpg_save:<id>`, the 4 Brothers Worlds in `dya_config` under `fbw:<id>:<key>`, one row per save key (its `js/cloud.js` section), and Punk Races, Stryx Pilot and Lútut Rider in `dya_config` `mini:pr:<id>`, `mini:sp:<id>` and `mini:lr:<id>` (`js/flake/mini_save.js`, which also keeps a guest's save in the browser and carries it onto the account at the first sign-in).
- **A new account** made on the home page starts with just email, password and display name. The first time it opens Dya'Akara, the game asks for an appearance and home region, gives the starting resources, and runs the tutorial.
- **Bans** can be for one game or for every game (Admin Panel → General → Bans, or each game's own Bans page). An every-game ban stops the account at the home page too.
- **Your account** (click your name on the home page): change your display name or password, or delete the account and everything every game saved on it.
- **Forgot your password?** on the sign-in box sends a request to the Admin Panel (General → Players), where an admin sets a new password and tells the player. The site sends no emails.
- **Install it:** `manifest.webmanifest` and the icons in `img/` make "Add to Home Screen" a full-screen Flake Games app.

**The Admin Panel** (`admin.html`) opens on **General**:
- **Home Page:** the studio name, and each game's name, tagline and preview image (upload one to replace the built-in screenshot).
- **Games:** the order of the games, hiding one, and "coming soon" slots.
- **Announcements:** pop-ups, the news feed, the banner, the maintenance screen and "refresh everyone", for everyone or one game.
- **Players:** every account in every game, password reset requests, set a new password, rename, ban, Dya'Akara's own account editor, delete.
- **Bans** and **Admin Password**.

Then one button per game. Dya'Akara's is its original full panel (plus its own Announcements). Torcain's Run, the 4 Brothers Worlds, Little Dungeon, Punk Races, Stryx Pilot and Lútut Rider each have an **Overview**, **Players** (every save: view and edit it as JSON, reset it, ban the player), **Announcements** aimed at that game, and **Bans**; the 4 Brothers also keep their **Guide**. A reset leaves a marker the game honours, so the copy in the player's browser doesn't come back.

**The admin password** is one password for every device, kept online as a slow salted hash (PBKDF2, in `dya_config` `admin_auth`). There is no built-in password any more. The first time `admin.html` opens after this change, it asks for the old admin password once and a new one (at least 8 characters). Change it any time under General → Admin Password. The page never sees the stored hash: it fetches only the salt, and the database checks the result (`flake_admin_check`). A signed-in Admin Panel tab sends that hash with every request (`x-flake-admin`), and once `supabase/security_2_lockdown.sql` is applied that is the only way to change admin settings, bans or other players' data. See **Database security** below.

## How to Play

**Option 1 — just open it:**
Open `index.html` in Chrome/Edge/Firefox. That's it.

**Option 2 — local server (recommended, avoids any file:// quirks):**
```bash
npm run dev          # serves on http://localhost:8000
# or, with no node at all:
python3 -m http.server 8000
```

**GitHub Codespaces:** open this repo in a Codespace, run `npm run dev`, and open the forwarded port 8000 when it pops up.

**Free permanent hosting:** every push to `main` auto-deploys to two places:
- **GitHub Pages** — `https://<your-username>.github.io/Dya-Akara-mbarutatu.3/` (`.github/workflows/deploy-pages.yml`). Requires Settings → Pages → Source → **GitHub Actions**, once.
- **Firebase Hosting** — `https://<your-firebase-project>.web.app` (`.github/workflows/deploy-firebase.yml`). Requires a one-time `FIREBASE_SERVICE_ACCOUNT` repository secret — see below.
- **Search engines** — every page carries a description, link-preview tags and game details for Google and Bing, the home page lists every game as plain links, and `robots.txt` and `sitemap.xml` sit at the root. All of it is written by `node tools/seo.js`; run it again after adding a game or moving the site (the home address is `SITE` at the top of that file, currently the Firebase one). To get found faster, add the site in [Google Search Console](https://search.google.com/search-console) (and Bing Webmaster Tools) and submit `sitemap.xml`.

Both serve the exact same static files, so both stay in sync automatically from now on.

<details>
<summary>One-time Firebase Hosting setup (only needed once, by whoever owns the Firebase project)</summary>

Uses a service account key rather than `firebase login:ci` — the CI-token login is deprecated and increasingly gets rejected (401) by Firebase's newer Hosting API.

1. [Firebase Console](https://console.firebase.google.com) → your project → gear icon → **Project settings** → **Service accounts** tab → **Generate new private key**. This downloads a `.json` file — keep it safe, it's a real credential.
2. Open that file in a text editor and copy its *entire* contents.
3. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret** → name it `FIREBASE_SERVICE_ACCOUNT` → paste the whole JSON as the value.
4. Push anything to `main` (or re-run the "Deploy Dya'Akara to Firebase Hosting" workflow from the Actions tab) — it deploys to the Firebase project ID named in `.firebaserc`. Note: a Firebase project's actual ID (what goes in `.firebaserc`, `firebase.json`'s `site`, and the workflow's `projectId`) is not always the same as the friendly name shown in the console — Firebase appends a random suffix if your preferred name was already taken globally. Check the exact `project_id` field in your service account JSON key if the deploy fails with a 403 permission error.
</details>

Create an account on the Flake Games home page and open Dya'Akara; after you choose an appearance and home region, the 14-step tutorial takes it from there: your first token is *you*, sung true as an Eikar. You'll finish the tutorial with exactly **13 tokens and 1,000 gold**, as designed.

**The Admin Panel** lives at `admin.html` on either hosting domain — outside the game UI, as specified. Its password is the same on both (see above). The local Dya'kukull AI population and local market/tournament flavor are stored per-browser-origin, so github.io and web.app each get their own — but real player accounts, the shared market, and admin's game-content edits are cloud-based via Supabase and identical on both. You are the admin.

## 4 Brothers World (2D pixel platformer)

A separate game by four brothers lives in **`four-brothers-world/`** — open `four-brothers-world/index.html` (or pick **The 4 Brothers Worlds** on the Flake Games home page). See `four-brothers-world/README.md` for how to play.

## Punk Races (mini game)

A side-on race in **`mini-games/punk-races/`**: you ride a Punk (a pumpkin with no eyes and no mouth, its vines growing from the top round the stem) and swing it tree to tree on its own leg-vines against three rival riders.

- **The vine:** hold `Space`, the mouse button, or anywhere on a touch screen, and a vine shoots to the glowing branch tip ahead and catches. Keep holding to swing (your Punk pumps at the bottom of the arc), and let go to fly. Hold again in the air to catch the next tree. On the ground, holding with no branch in reach jumps.
- **A clean release** (let go just past the bottom while rising forward) throws you a little harder and fills the boost; `Shift`, `X` or the ⚡ button spends a full boost. Ju fruit in the air fill it too.
- **Flips:** in the air, `↓`, `S` or the ↻ button flips your Punk. Finish before you land for boost (more for each flip in a row); land mid-flip and it tumbles.
- **Brittle branches** (grey, bare and cracked) snap if you hang on, and take a few seconds to grow back. Tuck in behind a rival for a **slipstream**, and mind the others: Punks bump.
- **Time and weather:** every race runs at dawn, midday, dusk or night (lanterns in the trees, torches at the gates, fireflies), and in clear weather, rain (wet bark is harder to catch) or wind.
- **Eight tracks** across the three Tatu, each built from its own seed: Beuhk Lanes, Hedge-Oak Run, the Snow-Melt Ford, Mistwood (Velki's fog), the Velki Spires (deep chasms), the Ashen Reach (geysers that throw you high), Venomgrove (bogs) and the Market Day Derby. Water makes you swim, thorns and venom slow you, and a fall into a chasm costs a slow climb out.
- **Online with friends:** host a room and share its five-letter code, or join one; up to 4 riders, with rivals in the empty seats. No account needed (guests pick a name); signed-in players have their online races and wins kept on their account. Each player's Punk runs on their own device and streams its position over Supabase Realtime (channel `pr-room-<code>`); the host runs the rivals and starts everyone together, and the course and weather come from shared seeds (`js/pr_net.js`; add `?net=local` to test with two tabs on one computer).
- **Easier to read:** every branch you can catch ends in a pale ring, holding in the air grabs the next branch in reach, and a gauge by your Punk shows the clean-release window while you swing.
- **Modes:** four **cups** (three races each, points per place, a purse for the winner; winning one opens the next tracks), **quick races**, **time trials** against the ghost of your best run (beat par for gold), and **Watch & Bet**, the market-day way: pick a runner at the bookmaker's odds and watch.
- **Your stable:** up to four Punks, each with Speed, Grip (vine reach), Spring (pumping and the clean release) and Nerve (boost). Train them with coins up to what each Punk can become, buy foals at the foal market (new ones after every race), pair two at the Grove for a foal that takes after both, and pick the colour of your rider's Aagac.
- **The look:** each race is painted from its seed: ridged mountains and hills in layers of haze, tree crowns painted cluster by cluster and lit from the sun, bark, earth and rock textures, swaying grass and flowers, water that reflects the sky, ferns in the foreground, bloom on everything that glows, light shafts and colour grading for the hour. Slow devices drop the heaviest effects on their own.
- Code: `js/pr_data.js` (tracks, cups, rivals, coats), `js/pr_sim.js` (the course, the swing physics, the rival riders; runs in node), `js/pr_art.js` (drawing), `js/pr_main.js` (the game). Shared effects (noise textures, bloom, ribbons, light shafts, grading): `js/flake/canvas_fx.js`. Tests: `tests/test_punk_races.js`.

## Stryx Pilot (mini game)

A flying game in **`mini-games/stryx-pilot/`**. You are a pilot Stryx, a flat stone grown into the pilot stump of an Eldi ship (a fire tree hollowed into a hull, pushed by a fire seed in the stern, with gold solar sails that win heat back from Pia'don's light), flying jobs between the ports of Velki, Xikia, Leotik and their Kalo.

- **Flying:** `←` `→` turn, `↑` pushes (burning the seed's heat), `↓` turns the sails into the wind to slow you, `Space` is a hard push, `E` lashes your vines and knocks away anything close. With a mouse or a finger, hold anywhere and the ship turns toward it and pushes.
- **The pull of the Tatu:** every Tatu and Kalo pulls you, the air near the ground is thick, and **landing** means touching down gently, nose up, on a port's pad. Come in fast and you knock the hull; wreck it and the academy tows you home.
- **The sky moves:** the Tatu and Kalo turn a little every day, so routes change. Twelve ports, from the Stryx Rakarvorac (home) and Beuhk to Velkinovek, Fyrsti'Vilag, Nekh FtiSular, Su'Kryundel, the Bolo Kalo shorelands, the Dancing Kalo, UlarKlug and the ruins of Villtur; the far ones open as your rank grows.
- **Jobs:** crates, fragile goods (knocks cost pay), mail (late mail is paid half), passengers (who tip for a smooth flight) and fire seeds (which can set the hold smouldering). Beat par for a bonus.
- **Hazards:** Tyndael swarms round Leotik and the Ashen Reach, Lutut that screech (which stuns) and then dive, sky rock along Bolo Kalo's path, storm cells off Nekh FtiSular, and the oath-mist by Aakalay that chills a seed. Now and then **the Waves of Memory** roll across the sky: ride them for speed and heat, and catch the RubberMcFly glowing in them.
- **The sky turns, on one clock:** the worlds are big and far apart, and they orbit and spin continuously on the **sky clock** (`SP.skyNow`, the same for every pilot; a sky day is ten minutes). Ports turn with their world and the air moves with it, so landing means matching the ground's speed. The clock runs in port too: every job is due at a time on it, shown in the **clock in the top-right corner** with a countdown.
- **The sky map** (`M` or 🗺): every world now or up to five minutes ahead, with orbit paths, the dangerous places, your hired skiffs and other pilots. Tap ports to plan a **route**; it shows when you'd reach each against when your jobs are due, and your route flies with you as numbered arrows.
- **The shared sky (online):** fly in the open sky with everyone online, or a private sky with a code. You see other pilots' ships; get alongside one carrying cargo, press `R` and hold there to **raid** a job out of their hold (raided goods pay less), and if someone hooks you, lash (`E`) to cut their vines. Ports and the ground are safe. No account needed; signed-in pilots keep their stats on their account. Each device runs its own ship and hold, and a ship being raided decides whether the raid held. Supabase Realtime, channel `sp-sky-<code>` (`js/sp_net.js`; `?net=local` tests with two tabs).
- **Pirates:** Duskareth raiders (knives out of the Duat), smugglers (who would rather run) and ghost ships (Duat shades; sometimes not quite there) patrol round the Tatu, chase anything carrying cargo, shoot and ram. Fight back with the **seed cannon** (`F`, a new shipwright part) and the lash, which also cuts knives out of the air. A pirate worn down **strikes her colours**; hold alongside and you board her.
- **Boarding battles, turn by turn** (`js/sp_battle.js`, `js/sp_battle_view.js`): the two decks side by side on a hex grid, gangplanks across the gap, every stack a figure with its count. Stacks act in order of speed and can move, attack (from the side you point from), shoot, wait or defend; a stack struck hand to hand strikes back once a round; shooters can't shoot with an enemy beside them, and lose half their harm beyond range (except Duat knives); luck doubles a blow, good morale gives another turn. Your Stryx is the commander: from the pilot stump it gives one **order** a round, paid for with will (vine lash, rally, seed flare, sail gust, binding roots), and the pirate captain has a knife storm and a Duat step. Units: Eikar deckhands, Kalo'Eik slingers, Karnen riggers (they swing over the gap), Keilia shieldwrights and Arena Stryx on your side; Duskareth cutthroats and knife-throwers, smuggler bravos and slingers, Duat shades (no retaliation, missiles often pass through) and the captain on theirs. A beaten crew may strike its colours early, and some of them may sign on with you. Or cut the vines and pull away.
- **Your crew, your fleet:** sign crew on at each port's crew hall (each port recruits different folk; new faces every sky day), up to five stacks. Folk towed out of the sky sometimes join you. Only **one crew hires on for coin** (from Ship's Pilot); every other ship in your fleet is **captured**: put her on a route (you take a cut, they draw a wage each sky day, settle at any port), or have her fly with you as an **escort** that fights beside you and sends its crew across when you board. Captains level up. Other pilots' ships are never at risk, only their cargo.
- **Bounties and reputation:** each port's bounty board names wanted captains (red pennant, tougher crew); take one and claim the bounty at any port. Taking pirates, rescues and on-time deliveries raise your reputation (better prices at the shipwright and the crew hall, better pay); raiding other pilots lowers it.
- **A secret:** there are rumours in the ports about where the Waves of Memory go (very far: follow them).
- **The ship** grows at any port's shipwright: fire seed, solar sails, hull, pilot vines and hold. The bark-mender mends the hull. The Stryx keeps a dry pilot's log as you fly.
- **More to fly for:** a heavy hold answers slowly; skimming fast past a Tatu is a paid **slingshot**; ports have market days, festivals, weddings and the Guild's post day (jobs bound there pay half again); and **skiffs adrift** blink red lanterns: hold alongside one and your vines take it in tow.
- **The look:** the Tatu and Kalo are painted pixel by pixel from noise (seas, coasts, forests, mountains, ice, craters, Leotik's lava), with drifting clouds, a night side with town lamps, glints on the sea and a glow of air; up close their horizons rise in mountains and trees. A nebula and two layers of stars behind, an aurora for the Waves of Memory, and bloom on the seed, the embers in the hull, the lanterns and the lightning.
- Code: `js/sp_data.js` (worlds, ports, jobs, parts, ranks, crews, ships, factions, orders, the log), `js/sp_sim.js` (the sky, the ship, the hazards, pirates, jobs and an autopilot; runs in node), `js/sp_battle.js` (the boarding battle rules and their AI; runs in node), `js/sp_battle_view.js` (the battle screen), `js/sp_art.js` (drawing), `js/sp_main.js` (the game). Tests: `tests/test_stryx_pilot.js`.

## Lútut Rider (mini game)

A distance game in **`mini-games/lutut-rider/`**. You are an Eikar on the back of a Lútut. Leap off a high cliff (from the roost, or out of a cave in the mountainside) and ride out over a long, rolling land as far as it will go, then spend the teeth you bring back on a better Lútut and go further. Design notes: `mini-games/lutut-rider/DESIGN.md`.

- **Two pedals:** **BEAT** (`→` `D` `Space`, or the right pedal) pushes you on and lifts the nose, runs on the ground and leaps from standing. Every beat costs meat. **TUCK** (`←` `A`, or the left pedal) folds the wings: the nose drops and you dive for speed, or brake on the ground. Let go of both and it glides, for free.
- **A stone with wings:** a Lútut is heavy. It holds the air only while it moves, stalls if the nose is too high, and can't climb on its wings alone, so speed from diving is everything.
- **Meat is fuel:** the gullet empties as you fly. Lútut eat meat only: Rock Hoppers, Albali Byrds (their horns sting and numb the wings), Shellbacks (only a fast Lútut can suck one in) and Mud Eels. It sucks them in and never bites.
- **Head of stone, tail of glass:** head first and fast, it breaks standing stones (and, when big, trees). The tail cracks if it strikes first, slaps down hard or catches something, and shatters after too many cracks. Your Eikar is thrown by a landing far too hard or too far off the slope.
- **Eight regions:** Beuhk Downs, The Road North (trees, warm air), The Shard Canyons (mesas and chasms), Duskwater Marsh (pools: stone sinks), Storm Ridge (gusting wind), then Emberfall (lava, strong hot air), The Frozen Teeth (ice and crevasses, no warm air) and Skyroot (giant trees that breathe warm air). Each has medals at 500, 1500, 3000, 6000, 10,000 and 15,000 m.
- **Progress:** teeth from pickups, prey, tricks (clean landings, long air, skimming, loops, smashes) and distance. Raise a Grown, Old, Storm or Ancient Lútut, upgrade the wing membrane, gullet, tail and saddle (20 levels each, every level compounding in full; each button shows what the next level changes), unlock regions, earn feats. Time in the air pays ×1.6 per km out with no cap. Your Eikar's **Renown** carries over to every Lútut and multiplies all pay ×1.25 a level, compounding.
- **Smack and screech:** a third and fourth control. SMACK swings the spiked tail ball (breaks small stones and trees, flips Shellbacks, knocks down sky hunters, vaults you off the ground); SCREECH lures Byrds to your mouth, flips Shellbacks, freezes runners and scares off what hunts up high.
- **Up high:** strings of sky teeth (worth more the higher they hang) and rare star teeth; Cloud Drifters and Sky Swifts to eat, Storm Rays and Barbwings to dodge. There's no ceiling, but the air thins, the cold eats your meat, and at 1,600 m the air runs out and the ride ends among the stars.
- **Riders, missions, Ascend:** seven Eikar riders with their own gifts, three missions per region that get harder as you finish them, and Ascending: start over with Sky-stones that multiply all pay for good.
- **The opening is 3D:** before you ride a Lútut you tame it (`js/lr_tame3d.js`), with Torcain's Run's own Lútut model (`rpg/assets/models/lutut.glb`) and Eikar (`rpg/js/actors.js`). Creep up while it isn't looking, leap on, lean against its rolls and grab on through its screeches until it gives in. Every Lútut you raise is tamed this way first.
- **How the ride looks:** Tuftwood's clarity with the real models' shapes. The land, sky, trees, prey and menus are painted the way Four Brothers: Tuftwood is (`js/lr_art_tw.js`: ink lines, soft gradients, pom-pom trees, three-tone grass, Gaegu). The Lútut and its Eikar are sprites rendered from Torcain's Run's own 3D models, side on like the 4 Brothers pixel sprite, posed by the model's own clips (Fly, Glide, Dive, Walk, Stand, Suck, Screech, Death), with an ink outline (`img/model/`, made by `node mini-games/lutut-rider/tools/render_sprites.js`). The earlier pixel look (`js/lr_art.js`) is kept in the folder but not loaded.
- **Code:** `js/lr_data.js` (numbers), `js/lr_sim.js` (the land and the ride, no drawing, runs in Node), `js/lr_art_tw.js` (the drawing), `img/model/` + `tools/render_sprites.js` (the model sprites), `js/lr_tame3d.js` (the 3D taming), `js/lr_main.js` (the roost, the ride screen, pay, sounds, saving). Tests: `node tests/test_lutut_rider.js`.

## Skaar Uverkhron (turn-based strategy)

A turn-based strategy game across the Mbaru Tatu lives in **`skaar-uverkhron/`** — open `skaar-uverkhron/index.html` (or pick **Skaar Uverkhron** on the Flake Games home page). You lead the Duskareth across four map layers (Velki, Xikia, Leotik and the Kalo), with towns of nine creatures, heroes who train at halls and carry memory cores, squadron captains, Urverk portals, the Sunear’Zikhron storm, hex battles with songs and sieges, a map editor, and online rooms. A full-screen new-game screen sets the map (random, with five sizes and generator options, or a made map), the difficulty, and each player's starting hero and bonus; saves load from a screen with map pictures; solo games keep personal records; online rooms have a chat, and battles between people are played by both of them on their own devices. Creature numbers and building costs can be changed in the Admin Panel. See `skaar-uverkhron/README.md` for how to play and how it is built, and `skaar-uverkhron/DESIGN.md` for every design decision. Saves go to the account as `dya_config` rows `su:<account>:<slot>`.

## Torcain's Run (3D single-player RPG)

A separate, semi-3D action RPG lives in **`rpg/`** — open `rpg/index.html` (or pick **Torcain’s Run** on the Flake Games home page). It runs on a vendored copy of three.js (`rpg/vendor/`), so it still needs no build step and works offline.

The true beginning, a prologue and two chapters so far, following the lore of the Mbaru Tatu. Your run is saved in the browser at every Nur Lantern and story beat; use **Continue** on the title screen to pick it back up.

Noka has moved to a new mountain and left a riddle. You play **Torcain** (Tanoc, now Stamijan) with **Phorus**, the Kalo’Eik Nur, as your companion.

- **The Beginning: the Last Skyfall (Velki, 307A).** A new run starts where the story does. Tanoc Filugani is thirteen, an orphan raised in Odda’s foundling house, and wants to be an Ahoac. On the afternoon of the Skyfall Odda sends him up to the north gate with supper for the Ahoac crew, and the captain lets him try their drill: practice sparks dropped from the gate tower, each landing where its shadow falls (catch five). Then, at sunset in Fyrsti’Vilag on Velki, he climbs the spire to watch the Xwi and the Snillers fight, blinking in and out of the world beyond the north gate. Then, by your own choice, he walks out of the gate toward it and gets caught in a tear in the air. Everything goes white. He wakes at midday, hatless, in front of the Carpenter’s stall in Fyrsti’Vilag on Xikia (a city with the same name as his own, on another Tatu). Buhkon gives him his first Aagac. A Xwi and a Sniller come through after him, and the shockwave knocks the hat off. The battle freezes to stare at him, the Xwi curse the Snillers into amulets and leave for good, and the square erupts. Buhkon hands him a Relic-bound bag and takes the cart to the north gate to wait. The first amulet Tanoc touches blinks him clean across the city to the south wall, and he has to fight his way back to the gate, gathering twelve amulets on the way: off the cobbles, out of a Kipsu’s mouth, out of a cracked garden wall (hack it open), from a frightened mother for finding her boy, snatched from a looter (and his friends come after you), and out of the Stryx’s mud fountain, where its vines grab you and you have to cut yourself free. City guards are taking amulets off anyone they see (stay out of their sight), a Duskareth agent in the north street chases you for the bag (outrun it), and a frightened young Punk needs calming, not killing. (Snillers are storm-genies: a spinning tornado below the waist, a torso of vine-like tendrils that swoop out into arms ending in loose tendrils rather than hands, and one head with a single cold teal eye.)
- **The Road North (six days, Xikia).** Tanoc and the Carpenter slip out of the city and walk north. First, though, the amulets rain on the market, and the first one Tanoc touches throws him onto the top deck of the city's home tree. He has to get down its great stair, which winds round the bark and through a gap in each deck, and cross the whole city to Buhkon at the north gate, gathering twelve amulets on the way. They're on the decks and in the streets, in a Kipsu's mouth, a cracked wall, a spilled cart, a well bucket, a looter's fist and the Stryx fountain, while guards and a Duskareth agent try to take them off him. Whatever the agent steals falls back out when it gives up, and if the city ever runs short, a stray amulet turns up, so the escape can always be finished. Day one crosses the low country: a family fleeing the city has lost a cart wheel in a field (help them and they give the boy a bun), an amulet hums in a hedge, a Kofi bolts across the road, and at dusk a half-there Sniller drifts over the fields. At the hedge-oak camp Buhkon hands him a fire-stone Relic and a deal: find its trigger before the next town and keep it. Day two climbs into the forest: a great pine has come down across the road (three swings of the hatchet through its thin middle), then the ford's stepping stones over snow-melt (fall in and you're back on the bank, freezing, with Buhkon laughing). Tanoc hunts alone, and the young Punk that has been following them reveals itself and gets a name from you. Day three is rain at camp: the cart’s axle has given out, so Tanoc cuts three straight ash saplings and the Carpenter shows him how to mend it, then explains Zikhron, Stygian and the factions — and that night the amulets hum and a pale Sniller leads Tanoc into the trees to a ring of stones, where it comes apart and leaves an amulet behind. Day four is the mountain pass: a rockslide (watch for the shadows), then a Rodak pack that won’t wait and, once two have fallen, the pack's leader. The fire-stone works on the road (`Q`). Day five is **Beuhk**, where the talk is all of Xwi, humming amulets, and a hatless boy in Fyrsti’Vilag, and the Carpenter sends Tanoc for supper: a loaf from Ama the baker and a lamp-wick from Hemla. Day six takes the little road west out of town, over the river, and into the trees.
- **The Carpenter’s property — a land of its own.** You leave Beuhk entirely: the little road west crosses the Brightwater on a plank bridge and runs under an arch of old pines, and the property loads. Then you walk the **forest path**, the deepwood: half a kilometre of winding road under giant trees whose roof of leaves shuts out the sky entirely. Down there it is dim and blue-green, and the light is the wood's own: seams glowing up the bark, beads along the branches, specks among the leaves, glowing moss on the stones, and toadstools in the litter. There is also a brook with a footbridge and a mossy waystone of the House of Eldi. At the top the trees open and the whole of it is below you: the land falls slowly away, a long green slope down to a great lake (nearly a kilometre across) that shines all the way to a dark forest on the far shore. The big house sits partway down, not on any summit — a rich family's house with two wings, a columned porch and a back terrace over the lake — with the workshop, a red barn with a loft, the tower with its outside stair, a woodshed, four big fenced fields, a garden, an orchard, a pasture of Punks, a well and a firepit in the yard, an old tree with a plank platform, a lane down to the old dock and a boathouse, a rocky lookout on the north hill, a hollow at the forest edge, and a dark mouth in the rocks of the north shore. Mountains only to the far south, a long way off; everywhere else the forest just goes on, and the edges are simply where it's too thick to push through. At night the toadstools, the lake and the fireflies glow. Walk east along the path to go back to Beuhk.
- **Indoors.** Walk up to a door and press `E`. Every building on the property opens into its own room, the way houses do in an old Hylian tale — the big house (breakfast on the long table, the house seals over the hearth, portraits, Zikhron story cores among the books, and Tanoc's loft bed up the stair), the workshop (benches, a cold violet stygian anvil, a half-built boat), the barn (stalls, hay, and a loft hideout), the tower (a stair winding up the inside to the empty shelves and the high window), the boathouse and the woodshed. Most cottages in Beuhk open too, each its own room, some with someone at home, a book on the shelf, or a bun in the basket.
- **Chapter I: The Carpenter’s Apprentice (Beuhk).** A new run stays with young Tanoc. He wakes in his loft bed in the big house, finds a humming longevity Relic in the mud by the old dock at the bottom of the slope, and brings it to the Carpenter, who tells him its trigger and teaches him **Nur’Hlyst** (`G`). Then come the dummy drills with a plain carpenter’s hatchet and a glide off the tower. No Duat, no Tukang, no Phorus yet; those come much later in his story.
  - **The two summers.** Then the apprenticeship, a season at a time. Each step is set by Buhkon, and the HUD shows the season.
    - **The first summer.** Carry the Carpenter’s work into Beuhk: a cradle for Ama, a tiller handle for Teodr and a lamp hook for Lirra. Then help Orrin the Keilia builder and his son **Venkin**, a boy about Tanoc’s age and his father’s apprentice, raise the storehouse by the square. Malsti Punks, drawn to the amulets, carry three of them off in the night; find them with Nur’Hlyst. Then the research begins: five tests at the bench (water, the fire-stone, stygian ore, Nur’Hlyst, two side by side), each with its own strange answer.
    - **Autumn.** Pull eight Ju for the harvest. Then it’s harvest night in Beuhk: a bonfire in the square, lanterns strung between the roofs, and your first match of Dya’Akara against Venkin (win or lose). After it, Venkin talks Tanoc into sneaking along the north shore at night to the cave everyone says hums: storm-glass inside, a den of Kipsu, and Buhkon with a lantern at the cave mouth.
    - **Winter.** Snow on the land. Rodak come down out of the north wood to the pasture at night; hold the fence. That night, in the loft, the amulet speaks for the first time, and asks to be taken to the old Eldi waystone on the forest path. Then ask people who know: Hemla the Kalo trader, Lirra the lamplighter, and (secretly) the Sniller itself at the waystone. The Snillers were cursed, not killed, and each has tasks it can’t name.
    - **Spring.** The Punk is big enough to ride: Old Ruut’s strays, a saddle, and a stall you place yourself. Then a long ride round the lake to the far shore, where the bones of the Carpenter’s first boat lie in the reeds; a field trip with Buhkon and Venkin to a ring of storm-glass in the forest hollow, where Nur’Hlyst shows how many tasks each amulet has left; and a climb to the lookout rocks, where Tanoc sees the wall of mist far to the north.
    - **The second summer.** Tanoc is fifteen, and the amulet starts to pull.
  - The Beuhk folk talk to young Tanoc as the Carpenter’s boy, not as Stamijan, and the quests that needed Phorus or the Duat are told without them.
- **Chapter II: The Megla Aagac.** Two years on, one of the Sniller amulets out of Fyrsti’Vilag starts tugging north. Talk to Buhkon when you’re ready, and Tanoc, now fifteen, rides his grown Punk up the river through a pass where the mist thickens with every bend.
  - **The ride.** Tanoc sits in the saddle on his grown Punk, and her vines work here the way they do at home: click to throw them at the pines, hold to swing, let go to fly.
  - **The pass.** The rockfall that kept him home is still across the road; the Punk hauls three boulders clear, and the split one needs the fire-stone. Higher up, the mist comes down so thick the road disappears, and the only way through is to find the four waymark cairns of the old walkers by the amulet’s hum.
  - **Day one.** At the clearing a Rodak pack watches from the treeline under trees so huge their tops are lost in the fog. Gather deadwood for the fire. The night by the fire is full of sounds: a screech, a bellow, a thin high scream, each just far enough apart to almost be okay.
  - **The forest.** In the morning a thud off the path, and the Punk grabs Tanoc and bolts. He goes back in alone. He finds a stunned Sru Vorn and a drag trail, and the Rodak walk with him to a line they won’t cross. Beyond it are ancient ruins, and in their one pristine wall a purple Relic. Three carved stones in the ring tell what the Akai Gek kept there, and warn about what sleeps under the hall.
  - **The Gynge.** Living rock erupts from the ground beneath him. In phase one, keep your distance and throw burning fire-stones (`Q`) into its maw when it gapes. Glowing rings warn of rock spikes, and the wall Relic wakes partway to make the stones burn twice as hot. At half health it tears itself out of the earth and chases you. When it rears up, press `Space` to slide under it and drive the axe into its soft belly.
  - **After the fight.** Tanoc takes the Gynge chip, a rubbing of the Akai Gek rune, and the Relic’s song, burned into his mind. He camps in the ruins, talking with the Sniller by the fire.
  - **Day two.** Wild Punks, then the Sru Vorn from the drag trail, awake and blaming him (beat it, don’t kill it). Velki slides across the sun and the forest goes dark, and the dark screamers are close: sneak past three Duskareth patrols, keeping out of their purple sight cones (running is loud). Then Tanoc climbs a watchtower tree into the Duskareth keep and drops the watcher, and every marking in the keep flares.
  - **The keep.** He falls into the courtyard and faces a fight he can’t win. “Shut up and HELP.” The Sniller comes out of the amulet, vast and ancient, puts every guard down, and heals him. In the little church the Ver master’s own Zikhron core turns him into a Malsti Punk with the ring on his stem.
  - **The ring.** Tanoc picks it up, and the Sniller must grant one request. The keep is cleansed and becomes his, open only to those he allows. You name the Malsti Punk.
  - **Day three.** The long way home: out of the green keep, past the Rodak waiting at their line, back to the clearing where the Punk has sat by the cold fire for two days. Then ride home down the pass at dusk.
- **Home: the first token.** Back on the Carpenter’s land, Buhkon teaches Tanoc to make his first token from the Gynge chip. Set the chip in the Okid’Relic (`E`), hold `E` to pour the liquid stygian, then sing the Gynge’s song (`A` `S` `D` `F` as each note crosses the line). The Gynge rises out of the Relic, the size of his hand, grinding its jaw, and goes into your Dya’Akara pouch as *the Gynge of the Megla Aagac*.
- *The chapters below follow Torcain years later. They stay reachable from older saved runs, while new runs focus on young Tanoc for now.*
- **Prologue: Beuhk (on Xikia).** Years later, Torcain comes home to Beuhk, a busy farming town where the Carpenter, Buhkon Eldi, once found Tanoc. Buhkon runs you through the controls in his yard, out along the forest path: training dummies, a Duat Strike at a high dummy, a glide off his tower, and finally **Nur’Hlyst** (`G`). Every townsperson has a side quest, and there's a shop, a forge, a hearth and a bounty board. Then fetch a fire seed from the Ember Grove: the Stryx (a pilot far sharper than any Eikar) flies you to the edge of the Ashen Reach, and it's three days on foot and two on wild Punks to Aakalay.
- **Rokarvac I: The Ruins of Aakalay.** Abandoned: no Eikar or Keilia, only a few animals. Recover five singing memory cores and offer them to the Oath Stone, and Torcain falls into the trance for real: as Kiet, in golden memory, he fights the **Kahizecvar duel** against Otlið, the Keilia Master of the Keep. (The Megla Aagac that grew where Otlið fell is only a dark tree now.) The trance shows Kiet and his great Nekh’Vorran Kireo’Nik — and the trigger of the Urverk beneath the stone. Phorus also finds the torn pages of the last journal. They start a run of hard side quests: rind-scarred trees that only answer Nur'Hlyst, then a den guarded by Rodak, and at the end **Skor'Thal** (Dearcineon: *great, ancient*), the peaceful old Punk. Sit with it, don't fight it.
- **Rokarvac II: The Isle of the Urverk (Leotik).** Through the Urverk with Venkin, Duro and Hemla, who follow you from Beuhk — and stranded when it closes. A stormy jungle with acid bogs, the ruins of Villtur and an Albali roost. Wake three Klug pillars, then face **Otlið, Woken**: the Urverk pours the Master's memory into stygian, stolen from a frightened Malsti Punk that goes free once he falls.

**Dya'Akara, in 3D.** The token game is playable inside the RPG, running the same match engine as the 2D game (`js/engine/match.js`) with the full rules: resource pulses, readying tokens, the extra cost for replaying fallen tokens, and carrying the rival's Relic home (or a one-token duel). Torcain stays on the field and throws his tokens; each one unfolds into a holographic creature that can't touch anyone real. Each match picks a scale (Small, Field or Life-size, where the biggest of a species stands at its true size), and big tokens are rare. Challenge Venkin, Sefa or Bosk in Beuhk (the market square is the arena), or Venkin, Kesh or Ila Vos at the Leotik camp. Torcain starts with the tokens he's carried since Velki; win more from rivals, or get Buhkon's Okid'Relic and sing new ones from creature parts (vine, fluff, oil, horn, ember, tusk, a sleeping Punk's shaving, a Malsti stem, and Skor'Thal's rind for one legendary token). The RPG collection is separate from your 2D Dya'Akara account. In a match: `Q`/`E` choose a token, `R` ready it, `1`–`5` pick a readied token, click to throw, `V` for an overhead view, and `Esc` to concede.

**Difficulty** is picked when you start a run:
- **Easy:** forgiving enemies, health regenerates, 5 healing vials, and you keep your shards when you fall.
- **Realistic:** enemies hit about 3.5× harder than on Easy and have nearly twice the health. Attacks, rolls, sprinting and jumping cost stamina. Nothing heals on its own and you get only 3 vials. When you die, your shards drop where you fell, and the wilds respawn whenever you rest. It is built to take several sittings.

**Creatures:** Wild Punks (eyeless, mouthless, walking on the vines that grow from the top), hand-sized Malsti Punks (not aggressive; they blink through the Duat to steal shards), Rodak (they shadow you and attack when you're weak), Kipsu (they steal shards and run), Albali Byrds (they dive from above; their horns paralyse, or poison on Leotik), Duskareth Vel (they throw knives out of the Duat), Tyndael (flying creatures made entirely of flame, whose fire keeps burning on the ground), Kofi (harmless horned furballs that scurry from everything), the legendary Skor'Thal, and the **Sru Vorn** mini-boss. Every creature model was rebuilt from the Esik field notes.

**An open world on a planet.** Xikia and Leotik are worlds, not floating islands. Each region is now open land roughly three times wider, bounded by natural barriers: ridges, cliffs, gorges and deep water. Phorus tells you why you can't go further. The land runs on to the horizon, and a few floating islets drift high overhead as scenery.
- **Beuhk:** the northern Xikia highlands, with Mirrormere, the Brightwater river, pine forests, the Crown Ridge, the Greyfang cliffs and the Sundered Gorge.
- **Aakalay:** the Ashen Reach, with the Oath Mere, the Flooded Quarter, the Russet and Ember Woods, the Ash Flats, the Rend chasm and the Kuni Spire.
- **Leotik:** a real island in a stormy ocean, with a harbour, beaches and sea cliffs, jungle river valleys, the Glass Lagoon, a smoking volcano and distant islands.

**Day and night.** A full day lasts about 18 minutes, from dawn through golden noon and dusk to a starry night with Pia'don's pale band across the sky. All creatures and people are bioluminescent: faint by day, glowing at night.

**The wilds.** Every Esik creature lives somewhere in the world, by biome, and most are rare:
- Uff, Mikolo Moko, Makari swarms, RubberMcFly, Grothyn, Tonguatjis, Stryx and Gynge.
- Very rarely, an Ular Naga, a Lutut or a wild Kuni Byrd.
- Water creatures are only ever in water: Raf Krabbi, Su Grothyn, Harkal and Hvaleia (swimming through the air above the water), and the great Su Naga.

**Ju fields and Sprengju.** Pull Ju (carrots) from the fields. Each region hides one Sprengju Relic Shaving; set it among the Ju and every pulse it wakes two Ju into Sprengju, which fly about the field. Catch them, then eat one for a boon or throw it with `X` and it bursts on impact.

**Albali Aagac.** Oak-sized trees whose ripe fruit falls and, left alone, hatches into an Albali Byrd (tame in Beuhk and Aakalay, Villtur on Leotik). Pick the fruit up before it hatches.

**The Megla Pass.** Like the exits out of Hyrule Field, an old road over the mountains joins Beuhk and Aakalay (*Megla* is Dearcineon for mist, and the road tops out in it). It runs Eldi-ward (west) from Beuhk over the Crown Ridge, and Fti-ward (north) out of the Reach. Cairns with Nur-lamps and a waymarker in Dearcineon directions mark where it leaves the land. Walk up into the mist and the days of travel pass in a few cards: three on foot, two on Brindle. You come out at the top of the same road in the other region, with Brindle and Phorus. From Beuhk it's blocked by a rockfall until the story has taken you to Aakalay. Each region remembers the lantern you last rested at, and the map shows the pass.

**The Sunear'Zikhron.** Every so often the Waves of Memory roll over the region: bands of memory-light pour across a violet sky, the land dims, and echoes of the folk who once walked there walk past again, made of light. RubberMcFly come out to play in it, and it's the only time they glow. Somewhere the storm has an eye, a slow-drifting column of quiet. Find it and keep pace with it for twenty breaths, and what lives there gives you a **true prophecy**: each one points at something that really happens later in the story. Prophecies are written into the Rokarvac, and keeping pace also restores you and earns shards.

**Lore in the wilds.** Kill a RubberMcFly, the most perfect creature, and the ShurgrEdan answers: a claw of light out of a quiet sky that can't be blocked (it takes most of your health, and can kill you on Realistic). Phorus will never shoot one. Rodak travel in threes, and if you fell one the rest of the pack is gone. The Rokarvac has new entries for the Sunear'Zikhron, RubberMcFly, the ShurgrEdan, the Megla Pass and the four Dearcineon directions.

**Your Punk.** Tanoc's Punk is the young mutt he saved in Fyrsti'Vilag, the one that followed him north. She trots at his heels and grows over a few hours of play.
- **The saddle:** Old Ruut in Beuhk gives you a saddle for finding his strays.
- **The stall:** bring the saddle to Buhkon and you choose where her stall goes. A frame follows you about, green where it fits; press E to build it there.
- **The steed:** the saddle is fitted, and she's yours to ride.
- **Saddlebags:** Tanoc's pack holds 40 materials, and her saddlebags carry more as she grows.
- **The cart:** the Carpenter's cart comes the whole way home with them. It's parked by the hearth in Beuhk, then in the yard.
- **Her gaits:** on the ground she sets off at a walk, breaks into a trot after a second of moving, and is at a full gallop after three. Stop, or run into something, and she drops back to a walk. `Shift` urges her on, so the seconds count twice as fast. The gait shows at the bottom of the screen.
- **Round the trunks:** throw a vine at a tree trunk (or a post), or at the one right beside her on that side when she's on the ground, and she whirls round it like a pole. Hold to keep going round (faster the longer you hold), `Space` to whirl faster, `Shift` / `C` to pull in or let out, and let go to fling off the way you're going.
- **The auto-swing:** hold `U` with both mouse buttons (or with `←` and `→`, or `A` and `D`) and she swings by herself, vine after vine. She lets go near the top of each arc, catches the next tree on the way down, and kicks at the bottom to keep her speed. Near a way she knows (the forest path's giants, the lane down to the dock) she follows it in whichever direction you were facing. Anywhere else she goes where you look. Let go of any key and you fly off with all your speed.

**Climbing the great trees.** The forest path's giants and the two colossi can be climbed.
- Against the trunk, `Space` takes hold.
- `W` and `S` climb up and down; `A` and `D` go round the trunk.
- `Space` again leaps off, and holding it glides you down.
- On your Punk it's three times as fast, her leg-vines gripping the bark.

**Everyone's day.** Folk keep their own hours, and you can watch them do it.
- **Buhkon** waters the beds at first light, then gardens at sunrise and works the greenhouse. He sees to the hives and splits timber in the yard, eats lunch by the firepit, prunes the orchard and stacks the winter wood. In the evening he cooks dinner in the kitchen, eats in the dining room, and reads in the library until bed. Every third night he stays up in the workshop until past one instead.
- **In Beuhk**, Ama is at her ovens before dawn and Duro at his forge by six. Teodr works the Ju field, Ruut counts the herd, Bosk works the pier, Orrin builds, and Lirra puts the lamps out at dawn and lights them at dusk. In the evening most of them gather round the town fire, and at night everyone goes home.
- **Finding them indoors:** knock at someone's door and they come out to talk. In the big house you'll find Buhkon in whatever room his evening has reached, and if he's asleep you can wake him.
- **The story comes first:** in the prologues, the festival and Venkin's drills, everyone keeps to where the story needs them.

**Nur Lanterns** only wake for someone carrying Nur: a Nur at your side, or a Relic with a Hurst in it.

**The creatures of the lore.** Every creature from the Mbaru Tatu notes is in the worlds, each built to match its description. A few examples:
- The Kofi Galta: a crescent body with blade spines and a fluffy dark tail tuft.
- The Stryx: a wide, flat stone body, rooted where it grew, with vines draped over it that rise to lash. No horns.
- The RubberMcFly: a ball with a beak, butterfly wings and two little legs.
- The Sru Vorn: long, low and heavy, with tusks and a spiked-ball tail.

New ones:
- The Api Buta: a blind manta of fire.
- The Cyitor: a one-eyed ghost with two sword-blade arms.
- The Xiw'Katkan: a fluffy, bat-winged devil with a trident.
- The Vyrenalur: a stag of shadow crowned with light.
- The Aerolhorn: vast, with long tendrils.
- The Great Nekh'Vorran: a ringed, ancient worm.

The Carpenter's land follows the notes:
- On the land: Punk herds, Kipsu, Albali Byrds, a Stryx by the workshop, RubberMcFly, Makari and Kofi everywhere.
- Across the lake: a territorial Sru Vorn and the wilder Kipsu packs.
- North, toward the Megla Aagac: Rodak, Lutut and Malsti Punks.
- In the lake: Harkal sharks, Grothyn, and down deep an ancient Su Naga.

The great ones are only ever seen from far off. The Aerolhorn crosses the sky now and then, the Nekh'Vorran arcs out of the land in the distance, and the Vyrenalur shows itself only at night, deep in the far forest, and is gone when you come close.

**Swimming and steep ground.** Deep water no longer stops you: wade in and Torcain swims, head and shoulders above the surface, in every lake, river and lagoon, and a little way out to sea off Leotik. Only the far sea and water by the region's edge turn you back. Swimming is slower, there's no rolling in the water, and land creatures won't follow you in. Ground steeper than about 51° can't be walked or hopped up any more; you slide along it, and you slip off ground that steep if you stop on it. Built stairs, piers and roofs are unaffected.

**Touch controls.** The RPG plays on phones and tablets, and the controls turn on at the first touch:
- **Moving:** a floating joystick on the left; push it past the rim to run.
- **Camera:** drag anywhere on the right to look around.
- **Buttons:** attack, jump/glide, dodge, Duat strike and interact. A row of Torcain's kit and tappable spell slots sit alongside. The top row opens pause, pack, skills, quests, map and the Rokarvac.
- **Dialogue and menus:** tap to advance dialogue; every menu has tap-to-close.

**Controllers and button mapping.** The RPG is made to be played with a controller (PS4, PS5, Xbox or any standard pad), and keyboard and mouse still work exactly as before. Every action can be put on any key, mouse button, mouse wheel, controller button, trigger or stick direction, or on a combo of two (hold one, press the other). An action can have as many bindings as you like. Open **Controls** on the title screen or in the pause menu: click a binding to remove it, or choose **+ add** and press whatever you want on it. The map is saved in this browser, and **Reset to defaults** puts it back. Code: `rpg/js/controls.js`.
- **Default controller layout (PlayStation names):** left stick moves, right stick looks · `✕` jump / glide · `○` dodge · `R1` attack (hold for the combo) · `R2` Duat Strike · `□` drink film · `△` talk / take / use · `L2` Sprengju (on a Punk: hold the vine's length) · `L3` sprint (a toggle; it lets go when you stop) · `R3` lock on · D-pad `↑` Nur Sense, `←` Nur'Hlyst, `↓` whistle, `→` Kuni Byrd · `L1` quick slot Q · `L1` + D-pad `↑ → ↓ ←` quick slots 1–4, `L1` + `△` slot 5, `L1` + `○` slot 6, `L1` + `✕` Dya'Akara overview · `Options` pause · `Touchpad` the book · `Create` the Rokarvac.
- **On a Punk:** the bumpers and triggers are her vines, each on its own side: `L1` or `L2` throws the left vine and `R1` or `R2` the right one (hold to swing, let go to fly) · `□` shove · `R3` hold the vines' length (a tap keeps them held) · hold D-pad `↑` to auto-swing · `✕` pump · `L3` reel in · `○` let out. These are their own actions in the Controls screen ("On a Punk"), so they only take those buttons while you ride.
- **Typing:** choose a text box with the controller (or have one take the cursor while you're on it) and an on-screen keyboard comes up: `✕` types the key under the highlight, `□` deletes, `△` is a space, `○` puts it away, and **Done** is Enter.
- **Menus with a controller:** the D-pad or left stick moves a highlight, `✕` chooses, `○` goes back, `L1` / `R1` change the book's tab, and the right stick scrolls. Left and right change sliders and lists. On the map, the left stick moves a pointer and `✕` travels. In conversation, up and down pick an answer and `✕` takes it.
- **Combos:** a button that starts a combo (like `L1`) does its own job when you tap it and let go without making a combo.
- **Labels follow your device:** the interact prompt and the quick-slot keys show the button for whatever you last used.

**Talking.** `Space` (or `E`, `Enter` or a click) advances a line. When there's a choice, `W`/`S` or the arrow keys move the highlight and `Space` takes it; the number keys still pick directly.

**The cities.** Both Fyrsti'Vilags are built from one kit: cottages, tall timbered houses with balconies and flower boxes, towers and arcades, lamp-posts, bunting across the streets, paved squares, market stalls and lanterns. The townsfolk walk real routes along the streets, stop to chat, sit on the fountain rim, gather to watch the sky, and run for the gates when it goes wrong. In each square stands a **Stryx mud fountain**, as in the lore: a Stryx grown into the fountain, throwing balls of bog mud thick with dissolved stygian into the air. The mud keeps changing colour, and the pieces that fly wide burst in showers of sparks. You can sit on the rim, but step into the basin and the Stryx defends its mud. On Xikia, Buhkon's stall has his cart beside it, with two Punks in the traces. Xikia's Fyrsti'Vilag is far bigger: the old market quarter sits just inside the north gate, and street after street runs south from it to the wall, round a home tree with houses on its decks that you can climb.

**Cutscenes.** The moments you only watch are filmed, not written on a black card. Letterbox bars slide in, the camera moves on its own and the words come up as subtitles over the picture; `Space` or a click skips to the next shot. This covers the Velki opening, the market, the cart out of the city, every day of the road and every campfire, the crest above the Carpenter's land, the mornings and the mountain passes. In the Velki battle the the Xwi and the Snillers are mostly light: soft veils, wing-feathers and storm-funnels that blink and streak across the sky, with only now and then a clear glimpse of a shape.
- **Dya'Akara:** ◀ ▶, Ready, 1–5, Throw and View buttons, or tap the field to throw.
- **Kuni Byrd:** climb and dive with the jump and dodge buttons.

**The Kuni Byrd (late game).** A Kuni Byrd nests on each region's highest perch. After Otlið, Woken falls, bring it three Albali fruit and it lets you ride. `B` calls it, `Space` climbs, `C` dives and `B` lands.

**Removed:** Ember Root, Mirrordew and Stonefruit are gone from both games. Old saves are cleaned up on load. Skith grass is now just green grass with white tips.

**Open-world RPG systems:**
- **Folk to talk to.** In Beuhk: Buhkon Eldi, Hemla (a Kalo'Eik trader), Duro (an Eikar smith), Venkin (a Keilia builder), Old Ruut (a Punk herder), Sefa and Fennek, and townsfolk Ama, Teodr, Lirra, Bosk and Orrin. At the Leotik camp: Venkin, Duro and Hemla again, plus Ila Vos (an Elsha'ryn herbalist) and Kesh (a Duskareth deserter).
- **Sixteen side quests**, with dialogue choices, plus **bounty boards** (Beuhk and the Leotik camp) with repeatable hunts.
- **Riding Brindle**: you swing like a web-slinger, from anything solid: trees, the eaves of houses, the tops of walls, posts, boulders, a hillside. The arrow keys aim the vine. `←` and `→` swing the aim to that side, `↑` reaches high and far, and `↓` takes something near and low. A small glowing seed shows where the vine will land. Press `Space` and one of Brindle's own leg-vines shoots out to a treetop ahead (aim with the camera and your speed), catches and holds. Then you fall into a real pendulum under it, with gravity and the rope doing the work, and come up the far side fast. Hold `Space` to ride the arc; let go to fly off with all that momentum, and press `Space` again in the air to catch the next tree. `WASD` nudges you mid-air, and the camera pulls back and widens as you pick up speed. There's no swing without something high to catch: on open ground the vines slap down for one small vault, and in the air a leg reaches and misses, so Brindle can no longer run about on thin air. `Caps Lock` (or `Z`) has Brindle lunge and lash with her vines. Wild and herd Punks swing round the trees too, up off the ground on their vines.
- **Quick slots** (`Q` and `1`–`6`): put whatever you like on them in the book (`I` → Gear). Any Relic whose trigger you've worked out goes on any slot — the fire-stone throws a pebble in a streak of flame, the humming stone gives you a second wind — and so can Torcain's Tukang flare, learned spells, a Sprengju throw, a flask of film, or Nur’Hlyst. A Relic goes onto the first free slot the moment you find its trigger.
- **Nur’Hlyst** (`G`): a golden pulse that reveals chests, gathering spots and quest objects — and the 21 hidden **Sniller amulets**, which pay out at 5, 10, 15 and 21.
- **A bestiary** (Beasts tab): hunt enough of a creature to study it for +15% damage against it.
- **Friendly creatures** that only fight if attacked: Kipsu families you can pet, a domestic Punk herd, and Albali that leave you alone.
- **A Punk mount, Brindle**: whistle with `H`, ride with `E`. Phorus rides too: some days he climbs up behind you on Brindle, other days he takes his own Punk, Lun (Dearcineon for moon and shadow; he's Kalo'Eik, moon-folk, and thinks this is very funny), and keeps pace alongside.
- **Gliding**: hold `Space` in the air.
- **Levels and perks**: three perk trees (Axe, Duat, Survival).
- **Spells** on keys `1`–`4`: Duat Pull, Fti Gust, Ular Quake and Nur Ward.
- **Items and crafting**: an inventory of materials, meals, axes and trinkets. Forge axes at Duro's cauldron and cook at a hearth or camp fire.
- **The world**: loot chests, gathering spots (ore, bark, stone, moss), and eight **Kalo Trials** (puzzles) that reward spells and Hurst seeds.
- **A world map** (`M`) with fast travel between lit lanterns.
- **Cloud saves**: progress saves to your Flake Games account (the same account as Dya'Akara), signed in on the home page.

**Nur Lanterns** are the checkpoints. Resting at one heals you, refills your Albali film, respawns enemies, and lets you spend zikhron shards on Vigor, Edge, Breath, Duat mastery, extra film vials and Tukang.

| Input | Action |
|---|---|
| `W A S D` + mouse | Move and look (click the world to capture the mouse) |
| `Shift` / `Space` / `C` | Sprint / jump / dodge roll |
| `Space` held, running at a ledge | Climb: he catches the top of a wall, crate, cart or rock within reach and pulls himself up |
| Left click | Three-strike axe combo |
| Right click | **Duat Strike**: the axe passes through the Duat to the foe you’re aiming at |
| `T` or middle click | Lock on to a target |

Fighting: locked on, he keeps facing the target and steps round it (sprint to break away). Attack out of a full sprint for a running blow that carries him through. A swing with nothing locked goes at the nearest foe ahead. Roll through a blow at the last moment and time slows for a breath, the stamina comes back, and the next blow hits harder. Let go of `Space` early for a short hop.
| `R` | Drink Albali film (heals and cures poison) |
| `Q` | **Tukang Flare**: releases full heat as a fire nova |
| `F` | **Nur Sense**: Phorus points out the next objective |
| `G` | **Nur’Hlyst**: reveal hidden things nearby |
| `1`–`4` / `H` | Spells / whistle for your Punk |
| `I` `K` `J` `M` | Gear and pack / skills / quests / map |
| `E` / `Tab` / `P` / `Esc` | Interact, talk or rest / Rokarvac journal / pause and settings (with a full-screen switch) / free the mouse and leave full screen |

**The look and the motion.** Folk stand on the ground: legs are solved from the feet up, with a real stride (heel, toe, a carried swing), hips and shoulders turning against each other, a lean into speed and into turns, and blows that wind up, strike and follow through. Capes are cloth. The camera adds contact shade read from depth, then a colour grade (Settings can turn the shade off). Water moves and glitters, the meadow is laid blade by blade round you and parts as you walk, tree crowns are sprays of leaf with the sun coming through, bark is furrowed, and the home trees have swept buttress roots, forking limbs and a layered crown, still hollow and with nothing built on the outside.

**Life in the world.** Butterflies and wildflowers in the meadows by day, lamplight pooling on the ground at night, windows dark by day and lit at night, soft cumulus in every sky, leaf sprays round every crown and needles on the pines. Folk standing about scratch their heads, stretch, or stand with hands on hips; soldiers and foes on guard keep their weapons in hand. Foes rock back when struck and fall over when beaten; Torcain collapses when beaten, swims a breaststroke, and leaves a trail of light through every blow.

**Keeping it smooth.** If frames run slow for a few seconds of play the game gives up, one step at a time, the contact shade, the thick meadow, then a fifth of the resolution. Settings has a switch to turn this off. Characters and creatures cast no shadow of their own (buildings, trees and the land still do).

**Real surfaces and your own models.** Walls, ground, roofs, cobbles and bark carry photographed materials (Poly Haven, CC0) laid on in world space; the ink lines and the oil-paint filter are off. Any character or creature can be played by a `.glb` of your own, and any model stood in the world as scenery: put the file in `rpg/assets/models/`, add an entry to `rpg/assets/models.json`, and see `rpg/assets/README.md`.

**Smoke test.** `node tools/rpg-smoke.js` loads every region and the prologue scenes in a headless browser (Playwright with Chromium) and reports any script error; name scenes to run only those (`xilia`, `property`, `aakalay`, `leotik`, `megla`, `road`, `velki`, `market`, `escape`).

Code (`rpg/js/`): `lens.js` the depth shade and grade, `assets.js` your own models, `xilia.js` (Beuhk), `world.js` (Aakalay) and `leotik.js` (Leotik) build the regions, `terrain.js` holds shared collision and instancing, `solid.js` makes everything you can see solid (all but the sky, water, grass and what's see-through or moving) on top of each region's hand-placed colliders, `sky.js` the skies, `ship.js` the Eldi ship, `actors.js` and `creatures.js` the models, `enemies.js` the creature AI, `progress.js` the difficulty, saves and upgrades (bump `SAVE_V` to reset every run), `bounties.js` the bounty boards, `dya3d.js` Dya'Akara in 3D, `story.js` all the text, and `main.js` the controls, combat, bosses and quests.

## Match Controls

| Input | Action |
|---|---|
| Mouse wheel over the card strip | Cycle through your pouch (9 cards visible, center highlighted) |
| Click a card | Centers **and readies** it (spends resources) |
| `SPACE` | Trigger readied slot 1 at the mouse cursor |
| `2` – `5` | Trigger readied slots 2–5 at the cursor |
| Drag a readied token onto the field | Trigger at that exact spot |
| `ESC` | Pause (real pause vs AI; cosmetic vs players, as designed) |

Win by getting the **Relic** to your hoard. Mikolo Moko and your sentient units will carry it; everything else on the field is either helping, hunting, or being spectacularly indifferent (looking at you, Uff).

## What's Implemented

Everything in the design document that can exist without a live backend or final art:

- **Match engine (Part III, VI, VII, VIII)** — deterministic fixed-timestep simulation; every launch creature's decision tree in priority order; per-individual trait variation; pulse system with voting + chaos mode; escalation at 10/15/20 min; tether fade at 80%/elimination at 100%; the exact draw rule; all key interaction rules (Kofi prey instinct, Tyndael tunnel vision, Naga dominance and first-head near-invincibility, Hvaleia jet size limits, Malsti Duat edge cases, ShurgrEdan retribution) and combo behaviors (live Eikar mounting, towers, Chemist supply lines, Ju + Sprengju Shaving).

  **Live mounting** — a creature tagged as a *mount* (the Domestic Punk, the Kuni Byrd) now spawns riderless and fights its own wild brain. Field a friendly **Eikar or Keilia** alongside it and the rider walks over and *actually mounts up* — drawn seated on the mount's back, with a little hop as it climbs on. The mount then hits harder, moves **faster**, and shields part of every blow, and fights on command like an Eikar (strategic targeting — relic carriers and enemy support first). Crucially, **the rider keeps its own trait and keeps fighting**: a mounted Archer still looses arrows, a Spear still throws its Hanii — *on top of* the mount's attacks, and it can't be struck directly while up there. That's what makes a mounted pair so strong. The **bond deepens the longer they ride**, so the pair keeps growing stronger through the match; if the mount falls, the rider is thrown clear and fights on foot. All deterministic, so lockstep netplay and replays stay byte-identical.
- **Full token roster (Part IV, V)** — all launch tokens, each minted as a specific *individual* with a locked behavior value (weighted lifetime energy average), personality diamonds, Eikar/Keilia trait layers, an auto-written backstory, life-history quirks with real field effects (25 in the pool), and a unique **physique**: every individual wears its own coat shade, build, and identifying markings (spots, dorsal stripe, facial blaze, pale feet) on the field and on its card.
- **Duel mode** — pick/random/blind, anything wagered, no Guild cut, wagered tokens permanently lost. Random assignment and Dya'kukull opponents only ever field tokens that actually fight (no fruit, relic shavings, or Ju Fields). The only draw a duel allows is a RubberMcFly in play; on a draw nobody wins, all wagers return to their owners, and the match reward is split evenly.
- **Brawl mode** — a *normal* standard match (resources, pulses, Relics, deploy your tokens over the pulse) but with **more than two players**, each keeping their **own hoard and Relic** with their **name floating above their camp**. Three shapes: **Team Battle** — allied sides at **2v2 / 3v3 / 5v5**, allies never fight each other; **Free-for-all** — 3 or 4 players, everyone for themselves; **Surrounded** — you hold the centre of the arena, ringed by rivals who each play for themselves, with an optional **King of the Hill** twist: pick, in the lobby, whether you're the **King** or an **Attacker**. The king holds a pre-built centre **castle** — a wall ring right around the hoard, a level-1 archer tower on each corner (each garrisons one of your own archers), and a permanently-manned Level-2 **keep** that fires as two archers on its own — draws **+50% resources** each pulse, and must **protect its Relic for a set number of minutes** (voted on the settings screen). Attackers hold no Relic of their own; the only prize is the hill. If the king fields a **Builder**, it upgrades the castle's corner towers and walls. **A side wins the instant it has captured EVERY rival's Relic** — and captures are permanent: once a Relic is carried into a camp it stays there, so there are **no take-backs** (you cannot steal your own Relic back, and a Relic knocked loose in the field is never auto-returned home). Built on an **alliance layer** (teams carry a `side`; targeting, friendly-fire, structures, zones, and the AI are all side-aware, so allies never harm each other while every rival side is a foe). **Multiplayer join & lobbies:** pick a shape and hit **Find a match** — the game searches the world for an **open brawl of the same shape** and drops you into its lobby (or hosts one for other searchers), and friends can also **Join a room** by code. Everyone lands in the **same two lobbies and readies up in both**: lobby 1 is the roster ready-up (once all present players are ready, empty seats **fill with Dya'kukull**), lobby 2 is the shared **pulse-settings vote with live chat** — every real player votes, and the Dya'kukull only add votes when there are fewer than two real players. Rival camps are seated from the world's Dya'kukull so their names are real. Brawl is a casual match: it **pays gold and XP** (no rank, nothing staked). Rematch re-runs the same setup. *(A 1v1 standard match is unchanged — `side` defaults to the team index, so two-team play is byte-identical.)*
- **The Hunt (roguelike summoner)** — a single-player, run-based mode on the main menu (🏹 Hunt). Pick a **Hunter** locked to one element, choose one of their **Artifact Forms** (a form can change element — and so Vaelk flavor and draft pool — base ability, and summon pool; Tanoc’s post-Stamijan form **Torcain** shows the system off with a wider, neutral/hybrid pool), then enter a hunting ground (**Velki**, **Xikia**, or **Leotik**) — a string of node battles. Combat introduces **Vaelk** — a resource all its own, separate from a token’s Fti/Su/Eldi/Ular ready cost, representing a Hunter’s inner drive to call beasts to their side. It comes in four elemental flavors (Fti’Vaelk, Su’Vaelk, Eldi’Vaelk, Ular’Vaelk; plural **Vaelkar**); a Hunter generates and spends only their own flavor, and **spends Vaelk to summon** beasts onto the field beside them. Summoned beasts fight with their existing locked behavior — the same match AI as everywhere else. Each Hunter’s draftable pool is the Collection roster **filtered to that element’s affinity** (automatic curation — no separate card set), and you **draft 1 of 3** after every won node. The final node of each ground is the **Quarry** — an existing legendary (Su Naga on Velki, Ular Naga on Xikia, Albali Villtur on Leotik) scaled into a **true boss**: a vast health pool, harder hits, largest size, and its own minions summoned each pulse (the Big Momma Kofi pattern scaled up). It is **meant to be brutally hard.** Beat the Quarry and you claim a crafting **piece of it carrying its exact stats** — take it to the workbench to sing that very monster into your Collection. Lose a fight and the run ends — run-only, with no permanent loss but the Quarry-piece you earn (deck and Vaelk reset each attempt). *(The older narrative-track Hunt is retired; **Expedition** is reserved for a later design. Tunable follow-ups: exact Vaelk regen/summon costs, per-ground node maps, and boss rosters.)*
- **Sandbox mode** — a testing ground in the Play tab: build **both** teams from tokens you own (no rentals), pick a terrain, and set the pulse rules yourself (interval, resources-per-pulse, Standard/Chaos — no vote, it's your sandbox). You then command **both** sides — ready and deploy for one team, then press **Tab** (or the ⇄ button) to hand command to the other and watch them fight. Resources, relic status, the token wheel and readied panel all follow whichever side you currently hold. Nothing is recorded: no XP, no gold, no stats, no rank, so it can't be farmed. Rematch re-runs the same two teams instantly.
- **Replays (Part XIV)** — stored as seed + input log, byte-identical playback, last 50 casual kept, tournament replays permanent.
- **Progression & economy (Part IX)** — exact XP bands, the full level-reward chest table with milestones, crafting costs, market tax by rarity, 75% Guild buyback, 50g listing fee, rentals at 25%→3%, titles with buffs (equipped-only), achievements, the complete 14-step tutorial.
- **Pre-match voting everywhere it belongs** — Quick Play vs AI, casual queue, challenges, tournaments, and cross-device private matches all open on the pulse-settings vote screen (interval, resources-per-pulse, Standard/Chaos, host-set terrain). Online private matches exchange both players' votes live over the room channel; the host stays authoritative on the final match parameters so the two lockstep sims never diverge. The tutorial and Hunts skip straight in, as before.
- **Token upgrading** — raise any individual token to the next rarity (Collection → token → ⬆ Upgrade rarity) for Okid + NgAkara. Its HP, damage, and speed climb to match a freshly-sung token of that tier, up to Torcain. The match engine reads the boosted stats directly, so an upgrade is felt on the field immediately.
- **Legacy narrative Hunt (Part X, retired)** — superseded on the main menu by the run-based Hunt above; kept dormant for existing Hunt slots and admin authoring. Every quarry is an **individual creature** the admin authors by hand in the Admin Panel (there is no default roster): its species, name, narrator, Track intro, encounter chain, and exact rewards are all entered by the admin. A creature can be hunted **once** — the first player to bring it down claims it for the whole world, it leaves every player's roster, and it moves to the admin's **Hunted** list. Players still earn a Hunt slot every 10 levels (expiring at the next band), and the Track keeps its narrator, 2 questions with the hidden ~5% temperament influence, encounter series, and hidden performance-scored payouts.
- **Tournaments (Part XI)** — circuit browser, Guild-sealed vs player-run, brackets with all six tabs, ranked at Regional+, title selection per tier (Local auto → Planet pick-3-keep-1), leaderboards, seasons ended by admin-activated Interplanetary.
- **All UI screens (Part XII)** — built to the locked wireframes: Pia'don login shot, the 9-card token wheel (not radial), collection with collapsible pouch builder, torchlit stalls with the seller-only market average, the crafting ritual (skippable), circular minimap, spinning-coin loading screen with lore tips, the lot.
- **Social (Part XIII)** — friends/pending/blocked, follows (cap 100), notifications (dismissed = gone), quick-chat only in match, reports to the Guild, public bans with collection-only access, spectator mode with cosmetic reactions.
- **Admin panel (Part XVI)** — tournaments, bans/appeals, frozen-token review (cleared/corrected/deleted/penalized), market monitor (local AND the shared online market), token spawning, announcements, trusted-seller grants, a **Hunts tab** where each huntable creature is authored by hand (species, name, narrator, Track intro, encounter chain, rewards) with an Available/Hunted split so consumed quarry retire on their own list, and the full **Dya'kukull tab** managing the 100 AI players who populate the market, stalls, queues, and brackets — now with global AI tuning dials, bulk operations, and per-AI collection management.
- **Live game editing from the admin panel** — every species is fully editable (stats, rarity/size bands, elements, behavior tree, per-individual trait ranges, dictionary text, and the sprite itself: rig, colors, feature layers, or an uploaded image with live animated preview; clone species into new ones), all game text (lore tips, story fragments, quick chat, plus game-wide exact-match UI string replacement), every balance/economy table, and the AI tuning dials. Edits are stored as overrides (`js/core/mods.js`), apply instantly, survive world resets, and — when online is configured — push to Supabase so **every player's game adopts them within a minute**.
- **The Rokarvac** (`rokarvac.html`, moved out of Dya'Akara onto the Flake Games home page) — click a world in the home page's sky to open its page: the Mbaru Tatu (any of the three Tatu, or the label under them), Katkan, Oskerarean, Su'Kryulndael, or Pia'don's star for whatever belongs to no one world or isn't certain yet (the Karnen of Trianu, the Xwi and Xiw, the Vyrenalur, the Aerolhorn, the Sniller). Each page has its chapters (the old world codex), its field notes, and its creatures (the old Vakarborac), each one clickable for a close-up. Creatures are still drawn in 2D by the Dya'Akara sprite engine until each has its 3D model. The **Lútut** already has its own: it opens on the full 3D file (every clip, the age variants, the low-detail mesh; drag to turn, pinch or scroll to zoom), with a button for how it looks in each game: Torcain's Run, Dya'Akara, Little Dungeon, Skaar Uverkhron, Stryx Pilot and the 4 Brothers Worlds (`js/flake/lutut_viewer.js`). Which world each thing belongs to: `js/data/rokarvac.js`; the words themselves stay in `DYA.lore.WORLD` and `js/data/species.js`.
- **The sky over the Mbaru Tatu** (`js/ui/mbaru_sky.js`) — the login shot, the main menu, and the codex share one canon-accurate sky: Velki at the heart of the cluster with Xikia and Leotik swinging around it, each Tatu with its own Kalo (Bolo Kalo among Velki's), Velki's misted north, Leotik's volcanic glints, the Sunear'Zikhron wrapping one world and then crossing through the Duat to the next with RubberMcFly glowing in it, Pia'don's outer cloud, and the far worlds Katkan, Oskerarean, and Su'Kryulndael. Honors reduced-motion. The field notes from the lore tips are in the Rokarvac now.

## Match Visuals (each one removable on its own)

Every visual layer on the match field is a separate plug-in file in `js/engine/fx/`, loaded by one `<script>` line in `dya-akara.html`. They only *draw* — none of them touches the simulation — so replays, lockstep netplay, and the tests are unaffected. Players can switch each one off under **Settings → Display → Match visuals**. To remove one for everybody, delete its file and its `<script>` line; nothing else refers to it.

| File | What it adds |
|---|---|
| `fx/ground_detail.js` | Grass, pebbles, cracks, dune ripples, ash, flagstones, and soft sunlight on the field (by terrain). Off on Low quality. |
| `fx/arena_frame.js` | Shaded field edges and a gold-trimmed border around the arena. |
| `fx/contact_shadows.js` | Soft shadows under creatures; flyers cast theirs from above. |
| `fx/pulse_ripple.js` | A ring rolls out from a hoard when resources pulse in. |
| `fx/relic_beacon.js` | A light column over each Relic, a trail behind its carrier, a flash on pickup. |
| `fx/hit_sparks.js` | Element-tinted sparks on hits; dust and a rising mote when a creature falls. |
| `fx/damage_numbers.js` | Floating damage/heal numbers (2 or more, merged so they never flood). |
| `fx/ambient_motes.js` | Fireflies, Elsha'ryn spores, embers, dust or sea spray, by terrain. Off on Low quality. |
| `fx/lighting.js` | Campfire glow at each hoard and a vignette that cools to teal in the Sunear'Zikhron. |
| `fx/camera_shake.js` | A short jolt when something big falls or the ShurgrEdan strikes (off with reduced motion). |

The HUD restyle (glass panels, shimmering pulse bar, gold minimap bezel, wheel tray) is `css/match_hud.css` — remove its `<link>` line to go back to the original HUD, or delete any one of its numbered blocks. The plug-in slots themselves are `js/engine/match_fx.js` plus five one-line hooks in `js/engine/render.js`.

## Character Looks (each one removable on its own)

How creatures and people are drawn — on the field, on cards, in the Vakarborac — can be layered or redesigned by plug-ins in `js/engine/looks/`, one file each, switchable under **Settings → Display → Character looks**. Delete a file and its `<script>` line to remove it; a removed species redesign falls back to the original drawing. An admin-uploaded sprite image always wins over any redesign. Display-only — the sim never sees them.

| File | What it does |
|---|---|
| `looks/kofi_galta.js` | The Kofi (and Big Momma Kofi) as the Kofi Galta: crescent body, blade-like spines, dark tail tuft. |
| `looks/living_motion.js` | Breathing at rest, leaning into a run, stretching into strikes. |
| `looks/volume_shading.js` | Light from the upper left and shade below, painted only on each body. Off on Low quality. |
| `looks/hit_flash.js` | A creature's exact shape flashes pale when it is struck. |
| `looks/ink_outline.js` | A thin dark outline around every creature. Off on Low quality. |

The slots are `js/engine/char_looks.js` (which also holds the shared floating-weapon drawing) and one hook in `SPR.draw`. Token cards get rarity frames, element glows, and a foil shine on Onnar-and-up from `css/card_frames.css` — remove its `<link>` for plain cards.

## Placeholder Art

Per the creator's direction, all creatures use **animated placeholder rigs**: a small four-legged animal for beasts, a small two-legged, two-armed acorn for humanoids — with species feature layers (extra heads for Naga, five horns for Albali Byrd, the flame crown for Tyndael, hair armor for Keilia…) so everything reads on the field. All animation states are in: idle, walk, run, attack, hit, death fade, dormant, plus signature specials (tongue strike, jet blast, screech, teleport, swarm thinning). Shader treatments per Part XIV: magical shimmer, per-creature bioluminescence (RubberMcFly only glows during the Sunear'Zikhron), tether fade, element-colored resource orbs.

**No music**, by design — the composer is handling that. The music channel exists in Settings and stays politely silent. Synthesized SFX are in (including the ShurgrEdan strike, with its own toggle).

## Online Play (real cross-device multiplayer)

**Dya'Akara is an online-first game.** The cloud (a free Supabase project) is the source of truth — a player's account lives in `dya_accounts`, and `localStorage` is only a local cache. On boot the game holds behind a blocking "Reaching the Guild…" overlay until the servers answer, and if the connection drops mid-session the same overlay returns until it comes back — so play never silently forks into a private local copy (`js/core/online_gate.js`). The deployment in `js/config.js` already ships with a live Supabase project baked in.

> **Offline mode is deliberate, not a fallback.** The local match engine is fully intact behind `DYA.onlineGate.allowOffline`, reserved for a future offline-vs-AI "camping" mode (play against the Dya'kukull with no connection). Until that mode ships, the game requires the cloud to sign in.

See **[ONLINE_SETUP.md](ONLINE_SETUP.md)** for the 10-minute setup. Everything below runs on that Supabase project (Firebase, if you use it, only *hosts the files* — it does not make the game online by itself):

- **Cross-device accounts — log in anywhere** — a player's whole save (collection, gold, level, friends, settings, achievements) is keyed to their email and lives in a `dya_accounts` table, not just one browser's `localStorage`. Log in with the same email+password on any computer — home, work, a phone browser — and pick up exactly where you left off. Bans travel the same way, enforced the moment you log in anywhere. (`js/core/account_cloud.js`.)
- **Cross-device friends** — every player gets a permanent 6-character **friend code** (shown at the top of the Friends screen once online). Exchange codes, send/accept requests, and see each other's live online status from any two computers. (`js/core/online.js`, plain REST, polled every 15s.)
- **Cross-device private matches** — Play → Private Match: one player opens a room and shares a 5-letter code, the other joins with it. Both computers run the identical deterministic simulation and exchange only inputs (lockstep over a Supabase Realtime channel, ~500ms input delay, desync detector included). (`js/core/netplay.js`.)
- **The shared player market — real buy & sell, no duplicates** — list a token to the online market and every player sees it; the full token travels with the listing. Buying is an **atomic conditional update**: exactly one buyer can ever win a token, and the moment they do it leaves the market for everyone else. The seller's device collects the proceeds (minus the Guild tax) on its next sync. Cancelling and admin pulls return the token home. (`js/core/market_online.js`.)
- **The official season — a ranked ladder across circuits** — the Guild's season is one long climb, not a bracket. **It doesn't start until the organizer (the admin) opens it** from the Admin Panel — a shared flag (via `dya_config`) that reaches every player within a minute; until then ranked ladder play is closed. Once open, everyone starts in their **Local** circuit and plays other players there; winning raises your ranked rating and **enough rating promotes you** up a circuit (Local → Regional → Half Planet → Whole Planet → Interplanetary), earning an official title at each. A match is **always available**: *Find a Season Match* pairs you with a real player in your circuit who's also searching (atomic claim over a shared queue → live match), or a Dya'kukull of your circuit fills in so you never wait. Shared leaderboard off real ratings. (`js/core/season.js`; `dya_season_queue` + `rank` on `dya_players`; rating→circuit model in `economy.js`.)
- **Shared bracket tournaments — real players across devices** — create a tournament and your friends **join it from their own devices** (optional **password** to keep it private). Tournaments are for real players: the Dya'kukull only pad the **empty** seats at start, never form a field by themselves, and a real player always seats ahead of a filler. A bracket is just normal matches played in a structure — a pairing between two real players is a **live head-to-head match** over the same lockstep engine as Private Matches (room + match derived from the bracket, nothing exchanged by hand; against a Dya'kukull filler you play their submitted pouch, and an absent live opponent falls back to their pouch so the bracket never stalls). Every match is recorded to history/stats, and the shared bracket fills in for everyone. **Titles come only from official season tournaments**, which the creator makes live and monitors from the Admin Panel. (`js/core/tournaments_online.js`; tables `dya_tournaments` / `dya_tournament_players`; seats are atomic inserts, one row per real registrant.)
- **Admin edits broadcast to all players** — the admin panel's creature/text/balance/AI edits push to a `dya_config` row that every game polls (`js/core/mods.js`). The Admin Panel can also look up and manage any player's cloud account, even one it's never locally seen.
- Configure once in `js/config.js` (bakes it into the deployment), or per-browser in-game via **Friends → Set up online play**. If you set up Supabase before this update, re-run `supabase/schema.sql` once — it's idempotent and just adds the new tables.
- ⚠ Same open-policy security model as the rest of this online layer (see [ONLINE_SETUP.md](ONLINE_SETUP.md#a-note-on-security)): fine for a game shared among people you trust, not equivalent to real per-account authentication.

**Online-first — and what may be played without a connection.** Dya'Akara is the shared world of the Mbaru Tatu, so it runs online-first: with no Supabase configured, or the cloud unreachable, the game shows the online-gate overlay rather than silently running a private copy. The only things playable without the Guild network are the honest practice modes against the machine — **Quick Play — vs AI**, a **Duel — vs AI**, and **Brawl** (multi-player team battles, free-for-all, and surrounded). Everything else — Ranked Season, the Matchmaking Queue, Private Match, Spectate, dueling a player, the Market, Tournaments, and the Hunts — is part of the shared world and passes through a single connect gate (`UI.requireOnline`), never a local silo. Online is configured out of the box in `js/config.js`, so the deployed game is online for everyone by default.

**The Dya'kukull are players.** The world's own hundred inhabitants fill the market, the queues, the brackets, and any empty seat — and to a player they are simply *players*. Nothing in the game reveals them as anything else: no "vs AI" label, no "offline stand-in", no "so you never wait". They stay a per-browser simulation behind the storage adapter (`DYA.store` in `js/core/state.js`) as world flavor rather than portable player data, but a real player always seats ahead of them, and a Dya'kukull only ever fills in seamlessly — indistinguishable from the person on the next computer.

## Deferred (matches Part XVII)

Sniller, Vyrenalur, Aerolhorn, Kalo'Eik variants, Api Buta, the Expedition and Challenge modes, Pia'don-tier titles, replay share links, variable pouch sizes, the Gynge flip mechanic (no current token can trigger it), WebXR/mobile, live tournament spectating (results and stats are shared and watchable, but streaming another pair's match in progress is not), and cross-device negotiation/offers on online listings (online listings are instant-buy; haggling stays on the local stalls).

## Tests

```bash
npm test                          # runs all four suites below
node tests/test_engine.js         # headless: determinism, replay exactness, duel/hunt/standard resolution, duel tie rules
node tests/test_netplay.js        # lockstep netplay: two simulated machines must stay tick-identical
node tests/test_mods_market.js    # admin live-edit overrides + shared market: atomic buys, no token duplicates
node tests/test_cloud_accounts.js # cross-device accounts: same login from a fresh "device", bans travel, offline fallback intact
node tests/test_flake_accounts.js # one Flake Games account: home-page sign-in, new accounts filled in by Dya'Akara, per-game and every-game bans, the 4 Brothers save on the account
node tests/test_punk_races.js     # Punk Races: courses built the same every time, every track finishable, the vine never stretches, odds, foals
node tests/test_stryx_pilot.js    # Stryx Pilot: the sky, landing and docking, heat, the routes flyable, hazards, jobs and pay, pirates, boarding battles
node tests/test_mini_save.js      # mini game saves: a guest's save, carried onto the account at sign-in, admin resets, bans
node tests/test_hunt_run.js       # The Hunt: hunter/form/ground data, element-filtered draft pool, single-flavor Vaelk economy, the Quarry boss + its exact-stats piece reward, run progression
```

---
*Launch design complete. The Guild is watching. Cordially.*

## Database security

The site talks to Supabase with its public key, so the database itself decides who may do what
(`supabase/security_1_functions.sql`, `supabase/security_2_lockdown.sql`):

- Every request says who is asking (`js/config.js` `DYA_CONFIG.authHeaders`): the signed-in account's id
  and password hash (`x-flake-account`, `x-flake-secret`), and inside a signed-in Admin Panel tab the
  admin hash (`x-flake-admin`). The password itself is never sent.
- **Accounts** (`dya_accounts`): only the account itself or the admin can read or change a row. Signing in
  (`flake_sign_in`), the "email taken?" check and password changes (`flake_change_password`) are server-side
  functions, so nobody can list emails or password hashes. A routine save can't change a password.
- **`dya_config`** rows by key: players' saves (`rpg_save:`, `fbw*:`, `su:`, `su_rooms:`, `su_rec:`, `mini:`)
  are private to their player; password-reset requests are admin-only; `admin_auth` can't be read; things
  every player writes while playing (`mods`, Skaar Uverkhron rooms, fights, chat, shared maps) need a signed-in
  account; everything else (home page, previews, bans, live broadcast, AI world, balance) only the admin can change.
- **Bans** (`dya_bans`): anyone reads, only the admin writes. **Friends, messages, market, tournaments, season
  queue**: anyone reads, only signed-in players write.
- Tests: `tests/test_db_security.js` checks all of this against a throwaway local Postgres (skipped where
  Postgres isn't installed); `tests/test_auth_headers.js` checks every database call sends the headers.

Still open (next steps): password hashes are a fast 32-bit hash, so a stronger one (with a re-hash on sign-in)
would be better; direct messages are readable by anyone who knows the player ids; any signed-in player can still
rewrite the shared `mods` document and Skaar Uverkhron rooms, which would need server-side functions for each
move to close fully.

