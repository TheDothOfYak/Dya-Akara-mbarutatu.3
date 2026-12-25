© 2026 Isaac Flake. All Rights Reserved.

# Torcain's Run: light on the web, full as an app

Isaac, 2026-12-24: a low-render web version, and the full game with full graphics as an app. All for free.

One game, one set of code, one save. `rpg/js/tier.js` decides which it is: **light** in a browser, **full** in the app
(`rpg/index.html?full` shows the full one in a browser, `?light` the light one in the app).

## To do, in order
- [x] 1. The light/full switch, and the light web settings
- [x] 2. The app (Electron): plays without the web, optional sign-in; Mac, Windows and Linux built free by GitHub Actions
- [x] 3. Full: real people (MakeHuman, CC0) for Torcain, Tanoc, Phorus and the named folk
- [x] 4. Full: finer ground, rock, wood and wall surfaces (Poly Haven 2K, CC0)
- [x] 5. Full: thicker woods and grass seen further, longer sharper shadows, sky light, reflections in water
- [x] 6. Full: scanned props and plants (Poly Haven, CC0)
- [x] 7. Full: creatures
- [x] 8. A "Download the full game" button on the web version (once there is a download to point at)
- [x] 9. Final checks: npm test, tools/rpg-smoke.js in both tiers, before/after pictures

The downloads go up as a release each time the version in `package.json` is raised (`.github/workflows/torcain-app.yml`).

1.2.0 is up (2026-12-24): checked on Linux without a graphics card. Not yet tried: how fast it runs on real graphics cards, and opening it on a real Mac or Windows PC.

If no free Mac turns up for a build, run its failed jobs again on GitHub.

Waiting on Isaac: putting the light version on the live site (main), and the VR code from his Mac.

## 1.4.0 (2026-12-24): the heavens and the air

Isaac: "Make it look even better. Like those clips I sent you. The night sky and the planets in the sky and just everything".

- `js/heavens.js`: the galaxy, the stars, the planets (their pictures are worked out once, the first time each is seen) and, in the full game, clouds with an inside, redrawn a tile at a time and faded over.
- `js/lens.js`: haze that glows toward the sun, ground mist, cloud shadows; colours fade by night (`uDark`).
- `js/sky.js`: haze takes the colour of the sky behind it, so far mountains go blue with height (every material's fog).
- `js/storysky.js`: `storyNight`, `storyClouds` and `storyAir` give the story's lands the same.
- `js/main.js`: higher ranges behind the ridge in Xilia and Aakalay (full game). `js/property.js`: glowing pods and drops where there were flat hexagons.

## 1.3.0 (2026-12-24): the rooms filled

Isaac: "look even better with as many free assets as you can find", and "a lot of the rooms look pretty empty".

- Free scanned things (Poly Haven, CC0): `house.glb`, `more.glb`, `things.glb` indoors, `wild.glb` and `lean.glb` outdoors, packed by `tools/props/pack2.py`; `js/props.js` loads them, the full game only.
- `js/dresser.js` fills every room: scenes along the bare walls, something hung above, groups on wide floors. Doorways, stairs and the story's places stay clear (checked by walking every kind of room from its door).
- `js/wild.js` grows plants among the meadow, square by square.
- A big house draws only the rooms you could see from where you stand.
- `js/lens.js`: corner shading smoothed; indoors has its own, warmer grade.
