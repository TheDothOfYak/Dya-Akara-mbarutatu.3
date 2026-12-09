# Dya'Akara VR

The full-immersion VR version of Dya'Akara, built in **Godot 4.3 + OpenXR**. Design: "Dya'Akara VR — Design Document (v2)". Build brief: FABLE-BRIEF.md. Progress: [PROGRESS.md](PROGRESS.md). Questions for Yak: [QUESTIONS.md](QUESTIONS.md).

## Test a match (the game starts in one)

Open `vr/` in Godot 4.3 and press Play. The game opens in **free play**: there is no AI and you control both sides (the **Switch side** button on the table moves you to the other stand). Start with `-- --scene=match` for a match against the AI. With no headset you get the desktop simulator.

**Headset controls** (throwing with the trigger, quick-draw, waking with A, aim snapping, moving between stands, the wrist menu, map, spyglass) are explained in [setup/README.md](setup/README.md). The steps below are for the desktop simulator.

1. Click the window. A small white dot marks the middle of your view.
2. To vote, hold both mouse buttons, aim at a ring's bead and press F. Then aim at **Link hordes** and press F. The field appears.
3. Press **P** to put your hand in the pouch on your hip. Press **2** or **4** to feel along to another token, then **hold the right mouse button** to pull it out. The coin shows the creature's name.
4. Still holding it, press **1** Fti, **2** Su, **3** Eldi or **4** Ular to rub one jewel and pay that resource. Lit jewels are paid.
5. Look at the spot on the field where it should land and **let go of the right mouse button** to throw.
6. Hold both mouse buttons, aim at the coin and press **F**. It comes alive.

**Concede** is on the table beside you. When a match ends, the result floats in front of you; **Leave** starts a new match.

Useful options (after `--` on the Godot command line, or under Project Settings > Run > Main Run Args):
- `--seed=5`: the same match every time.
- `--start_resources=40`: both players start with 40 resources (10 of each), for trying expensive creatures such as the Lutut (cost 15) without waiting. For testing only; real matches start with none.
- `--hand_model=shapes`: the old hands built from shapes instead of the rigged hands.
- `--hand_pose=raw`: the old hand angle, if the hands look wrong on a headset.

**Hands:** the rigged hands in `presentation/hands/` are the CC0 hands from Godot XR Tools (licence in `presentation/hands/LICENSE_hands_CC0.md`), drawn in clean white with the wrist fading out.

## Run it

1. Install Godot 4.3 (standard build, free): https://godotengine.org/download
2. Open this `vr/` folder as a project and press Play.
3. With a headset connected through OpenXR it runs in VR. With no headset it starts the **desktop simulator** automatically.

Start somewhere else with `-- --scene=NAME`: `match` (default, in free play), `tower`, `town`, `workshop`, `wilds`, `lobby`, `replay`, `main` (creature line-up). Add `--autoplay` to watch a bot use the hands in `match`, `tower`, `town`, `workshop` or `wilds`; add `--fresh --save=test` to use a throwaway save.

Desktop simulator controls:

| Input | Does |
|---|---|
| Click, then mouse | Look |
| W A S D | Walk (left stick) |
| Q / E | Turn (right stick) |
| Tab | Switch the active hand |
| Left mouse / Right mouse | Trigger / Grip on the active hand |
| F / G | A / B button on the active hand |
| Hold Alt + mouse, wheel | Move the active hand |
| 1 2 3 4 | Thumbstick flick up / right / down / left |
| R | Put the hands back |

## Check it

```
godot --headless --import                      # once, after cloning
godot --headless -s tests/run_tests.gd         # rules, replays, sandbox, model drop-in
godot --headless -- --selftest                 # saves, town, wagers, workshop, wilds
godot --headless -- --compile_check            # every script loads
godot --headless -- --net=host                 # network check: run with --net=join and --net=spectate in two more terminals
godot --headless -s tools/check_creatures.gd   # creature folders and dropped-in models
```

Bots that play through the simulated hands (run with a window; each prints PASS or its result):

```
godot -- --scene=match --autoplay --seed=5 --speed=4           # a whole match, then REPLAY EXACT
godot -- --scene=match --desktop_test --seed=5 --speed=2 --start_resources=40   # keys and mouse only
godot -- --assist_test        # trigger send, stick nudge, snapping, A to wake, magnet, quick-draw, teleport
godot -- --ease_test          # pay with A, cards, auto-wake
godot -- --helpers_test       # map, spyglass, wrist menu, alerts
godot -- --hands_test         # grip, handful, jewels, brace
godot -- --vr_walkthrough     # plays as a headset player and lists what is still hard to read or reach
godot -- --token_look         # how big token names look in the headset
godot -- --hand_look          # pictures of the hands
godot -- --scene=tower --autoplay --fresh --save=bot           # also town, workshop, wilds
```

## Layers

| Folder | Layer | Holds |
|---|---|---|
| `sim/` | Simulation | Match rules, seeded RNG, AI, replays. No nodes, no graphics, no devices |
| `presentation/` | Presentation | Scenes, creature views, effects, audio |
| `input/` | Input | Headset rig, hands, desktop simulator, grabbing, laser, throwing |
| `data/` | Data | One folder per creature, loaders, saves, NPCs, dialogue |
| `net/` | Multiplayer | Host-authoritative session: inputs only, one frame per tick |
| `scenes/` | Scenes | Tower, match, town, workshop, wilds, lobby, replay |
| `tools/` | Tools | Check script, screenshot helper, test bots (`*_test.gd`, `*_bot.gd`, walkthrough) |
| `tests/` | Tests | Headless test runner |

## Dropping in a real creature model

1. Put the model (`.glb` preferred) in `data/creatures/<creature id>/`.
2. In that folder's `creature.json` set `"model": {"file": "model.glb", "scale": 1.0, "animations": {"idle": "...", "walk": "...", "attack": "...", "hurt": "..."}}` and fill `"attachments"` (eyes, mouth, hands, relic_mount as `[x, y, z]`).
3. Run the check script. It reports every problem in plain words. Anything missing falls back to the placeholder, so the game always runs.

No code changes are needed: the match, tower, wilds and token hologram all load whatever the folder holds.
