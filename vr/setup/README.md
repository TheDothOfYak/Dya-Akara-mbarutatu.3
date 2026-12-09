# Set up Dya'Akara VR on your laptop

Everything needed to get the VR game running on your own computer and start testing the match.
This folder is written for two readers: **you**, and **a Claude Code session running on your laptop**.

## Quick start (you)

Open a terminal (Windows: PowerShell; macOS: Terminal), then paste **one** line.

**Windows**
```powershell
powershell -ExecutionPolicy Bypass -c "iwr -useb https://raw.githubusercontent.com/TheDothOfYak/Dya-Akara-mbarutatu.3/claude/new-session-xn6udb/vr/setup/setup.ps1 | iex"
```

**macOS or Linux**
```bash
curl -fsSL https://raw.githubusercontent.com/TheDothOfYak/Dya-Akara-mbarutatu.3/claude/new-session-xn6udb/vr/setup/setup.sh | bash
```

What it does:
1. Makes a folder `DyaAkaraVR` in your home folder (your user folder on Windows).
2. Downloads Godot 4.3 (free, about 50 MB) into it. Godot is not installed system-wide.
3. Downloads the game from GitHub (the `claude/new-session-xn6udb` branch). It uses `git` if you have it, so later runs update the game, and a zip if you don't.
4. Prepares the project once, then starts the game. It opens straight into a free-play match where you control both sides.

Run the same line again any time to update to the newest version and play.

To open it in the Godot editor instead (to look around or change things), add `edit`: on Windows run `setup.ps1 -Edit`, on macOS/Linux run `bash setup.sh edit`, from the `DyaAkaraVR` folder.

## Free play: you control both sides (what the game starts in now)

The game now starts in a free-play test match. There is no AI: both sides are yours.
- Each side's pouch holds **3 Spear Eikar, an Archer Eikar, a Lútut, a Builder Keilia and a Domestic Punk** for the Eikar to ride. The rest of the creatures are shared out between the two pouches, so every creature is in one of them.
- Both sides start with 60 resources.
- The table beside you has two extra buttons. **Switch side** moves you to the other side's stand, with that side's pouch, brace and coins. Let go of any coin first. **+10 each** gives the side you are playing 10 more of every resource.
- The scale ring on your horde token decides the size by itself (turn it all the way for life size).
- A label over the table shows which side you are playing.

To play a normal match against the AI instead, add `--scene=match` (Windows: `setup.ps1 -GameArgs "--scene=match"`).

## Playing the match (desktop, no headset)

| Do this | To |
|---|---|
| Click the window | Capture the mouse (Esc lets it go). A white dot marks where you look |
| Mouse | Look |
| W A S D / Q E | Walk / turn |
| Hold both mouse buttons, aim, press **F** | Laser: turn a ring bead, press **Link hordes**, bring a coin to life |
| **P** | Reach into the pouch on your hip |
| **2** / **4** (hand in pouch) | Feel along to the next token (a tick, stronger for bigger creatures) |
| Hold **right mouse** | Grip: pull the token out and keep holding it (both buttons in the pouch: a handful of three) |
| **1 2 3 4** (holding a token) | Rub one jewel: Fti, Su, Eldi, Ular |
| Look at the field, let go of **right mouse** | Throw the coin to that spot |
| **Concede** on the table beside you | End the match |

Steps for a match: vote with the rings (optional), **Link hordes**, P, pull a token, rub its jewels until all are lit, throw, laser + F.

The Lutut costs about 15 resources. To try it without waiting, start the game with `--start_resources=40`:
on Windows `setup.ps1 -GameArgs "--start_resources=40"`, on macOS/Linux `bash setup.sh play --start_resources=40`.
Other options: `--seed=5` (the same match every time), `--scene=tower` / `town` / `workshop` / `wilds` (the other places).

With a headset: to set a ring on your horde token, put your fingertip on its bead (it glows), squeeze the trigger to pinch it, and drag it round the ring. It clicks into each setting; let go of the trigger to leave it there. Poking a bead no longer changes it.

With a headset, the easy way to play a token:
1. Grip in the pouch on your hip pulls a token out. A big card above it shows its name and each cost (paid / needed / what you have). Bring a hand near a token on the table or brace to see its card too.
2. Press **A / X** while holding it: pays everything you can afford at once. (Rubbing single jewels still works.)
3. When it says READY, point it down at the field. A dotted arc and a gold ring show where it will land. **Pull the trigger to send it.** (An unpaid token can be sent too and paid for on the field. Letting go of grip never throws.)
4. On the field it gets a ring on the ground and a pillar of light, gold when ready. Hold the **trigger** to point (no grip needed), aim anywhere inside the ring, and let go of the trigger (or press A). It comes to life.

Hands: sculpted, rigged hands (the CC0 hands from Godot XR Tools, see `presentation/hands/LICENSE_hands_CC0.md`) in clean white, fading out at the wrist. Grip closes the middle, ring and little fingers and the thumb; the trigger curls the index finger, so grip alone points. The hand turns see-through while it holds a token. `--hand_model=shapes` brings back the old hands built from shapes. Your virtual hands follow your real ones. The fingers point where yours point and the wrist runs back along your forearm (it used to run down the controller handle, so the arm hung straight down). If they ever look wrong on a headset, start with `--hand_pose=raw` to get the old behaviour, and tell Claude what you see.

New helpers:
- **Map behind you** (big fields): turn round. A table-sized live map shows the field with your horde nearest you, just as you see the field when you face it. Gold and red dots are creatures (a white ring means a flyer). Hold a token over the map: a gold ring shows where it will land; let go and it flies there. Your tokens on the field show as pins: touch a pin to wake that token. The map comes with you when you change stands.
- **Spyglass** on your other hip: grip it and raise it to your eye. Your view through it zooms in, in full 3D, with a dark round edge like a real glass. Lower it and your normal view comes back. Stick up/down zooms (3× to 19×). Let go and it returns to your hip.
- **Coin markers:** a small gold or red coin floats over every creature so you can spot it and see whose it is, even far away. Turn them off in the wrist menu.
- **Point at a creature** (trigger laser) to see its card: name, side, health, what it is doing, rider or mount, relic.
- **Wrist menu**: turn the palm of your brace hand toward your face. Wake on landing, Pause, Speed (1/4×, 1/2×, 1×, 2×), Free tokens (free play), Coin markers, Hints, Seated, Turning, Teleport fade, Aim snapping, Re-centre view, Restart match. Press with the other hand's fingertip.
- **Table back rows**: Wake on landing, Pause, Speed, Free tokens, Restart.
- **Alerts** float low in your view with a buzz: pulses (what you got), a token paid or alive, your creature fell, relics, strongholds.
- **Hover glow**: whatever a squeeze would grab glows softly; so does the button, jewel or pin your fingertip is about to press.
- **Button hints** float over each hand and change with what you are doing. They switch themselves off after a while; turn them back on in the wrist menu.

More help while playing:
- **Hand in the pouch**: a card floats in front of you showing the token your fingers are on ("3 of 24"), its costs, and whether you can pay for it now (or what you are short). Stick left/right moves to the next token. Stick **up/down jumps to the next token you can afford**.
- **Look at your brace wrist**: it shows your Fti / Su / Eldi / Ular and the seconds to the next pulse.
- **Wake on landing** (button on your table and wrist menu, off by default): a fully paid token comes to life by itself the moment it lands, so you skip the waking step. It is remembered between games.

**Throwing and waking (headset):**
- **Hold a token and point at the field**: a dotted arc and a gold ring show where it will land. **Pull the trigger to send it.** Letting go of grip never throws: it drops the token back in the pouch (or on the table if you are over it).
- **Fine-tune with the stick** while aiming: up pushes the ring away from you, sideways moves it sideways.
- **The ring snaps** to useful spots (just in front of your horde, the middle line, beside the nearest enemy, beside your own creatures) with a little click. Hold the stick pressed in, or nudge it, to place freely. Turn snapping off in the wrist menu (Aim snapping).
- **Quick-draw**: hand in the pouch, stick picks a token, **A pays for it**, **hold the trigger** and it comes out into your hand; point at the field and **let go of the trigger** to send it. No grip needed.
- **A / X with an empty hand wakes the token you placed last**, wherever it is. Hold A and flick the stick left/right to pick another (its name shows over it), let go of A to wake it. It pays for it first if you can.
- **The laser snaps onto ready tokens**: point roughly at a gold pillar and the laser locks on with a buzz; let go of the trigger to wake it.

**Moving (big fields):**
- **Off-hand stick forward**: an arc shows to the stand you point at; let go of the stick to jump there.
- **Flick the off-hand stick left/right** to hop to the next stand along.
- Each jump fades in from black and buzzes both hands. Wrist menu: Teleport fade, Turning (snap 30°, snap 45°, smooth).

Stands (big fields): 5 across each end (your main one behind your horde in the middle) and 4 down each long side at different heights. You can also point the trigger laser at a stand's blue pad and let go. Your table comes with you.

With a headset: grip pulls one token from the pouch, grip and trigger pull a handful of three. Touch a jewel with the index finger of your other hand to rub it. Set coins on the brace on your other forearm.

With a headset: connect it through its PC link app (Meta Quest Link, SteamVR or Windows Mixed Reality) with OpenXR set as active, then start the game. It runs in VR when a headset is found.

## For a Claude Code session on this laptop

You are setting up and supporting Yak's test of the Dya'Akara VR match on Yak's own computer.

1. **Set up:** run the setup script for this OS (above). It is idempotent. Install location: `~/DyaAkaraVR` (Windows: `$HOME\DyaAkaraVR`). Godot binary: `~/DyaAkaraVR/godot/`. Project: `~/DyaAkaraVR/game/vr/`.
2. **Check it works** (headless, from the project folder `game/vr`):
   - `<godot> --headless --path . --import` once (the script does this)
   - `<godot> --headless --path . -s tests/run_tests.gd` → expect `63 checks passed, 0 failed`
   - `<godot> --headless --path . -- --compile_check` → expect `compile check done, 0 bad`
   - `<godot> --headless --path . -s tools/check_creatures.gd -- lutut` → the Lutut uses its real model (`[PROBLEMS] lutut — real model`, with notes on triangle and texture budget; that is expected)
3. **Start the game for Yak:** `<godot> --path .` (it opens a free-play match, both sides Yak's; `-- --scene=match` gives a match against the AI). Add `-- --start_resources=40` to afford the Lutut at once.
4. **Watch a full match by itself** (a bot plays it through the simulated hands): `<godot> --path . -- --scene=match --autoplay --seed=5 --speed=4` → prints `AUTOPLAY RESULT` and `REPLAY EXACT`.
5. **Desktop-controls test** (a bot uses only keys and mouse, plays the Lutut): `<godot> --path . -- --scene=match --desktop_test --seed=5 --speed=2 --start_resources=40` → prints `DESKTOP ...` lines ending `DESKTOP replay exact: true`.
6. Read `vr/README.md`, `vr/PROGRESS.md` (state and known problems) and `vr/QUESTIONS.md` (open choices for Yak) before changing anything.
7. Work on branch `claude/new-session-xn6udb`. The match rules are in `vr/sim/` (deterministic: never use unseeded randomness there), the match scene is `vr/scenes/match.gd`, input is in `vr/input/`.
8. Yak owns all lore, names, music and art. Do not invent lore; log open choices in `vr/QUESTIONS.md`.

Troubleshooting:
- **macOS says Godot "cannot be opened"**: the script clears the download quarantine flag. If it still refuses, right-click Godot.app → Open once.
- **Windows SmartScreen** may warn about Godot: More info → Run anyway (Godot is the official build from godotengine.org's GitHub releases).
- **Black window or crash on start** (old graphics drivers): the project uses the Compatibility renderer (OpenGL 3.3). Update the graphics driver.
- **"OpenXR failed to start"** in the log is normal without a headset; it falls back to the desktop simulator.
- **Slow in the town or the wilds** on a weak laptop: these places are heavy; the match is light.
