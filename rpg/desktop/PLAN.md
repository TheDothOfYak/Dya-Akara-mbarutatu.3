© 2026 Isaac Flake. All Rights Reserved.

# Torcain's Run: light on the web, full as an app

Isaac, 2026-12-24: a low-render web version, and the full game with full graphics as an app. All for free.

One game, one set of code, one save. `rpg/js/tier.js` decides which it is: **light** in a browser, **full** in the app
(`rpg/index.html?full` shows the full one in a browser, `?light` the light one in the app).

## To do, in order
- [x] 1. The light/full switch, and the light web settings
- [ ] 2. The app (Electron): plays without the web, optional sign-in; Mac, Windows and Linux built free by GitHub Actions
- [x] 3. Full: real people (MakeHuman, CC0) for Torcain, Tanoc, Phorus and the named folk
- [ ] 4. Full: finer ground, rock, wood and wall surfaces (Poly Haven 2K, CC0)
- [ ] 5. Full: thicker woods and grass seen further, longer sharper shadows, sky light, reflections in water
- [ ] 6. Full: scanned props and plants (Poly Haven, CC0)
- [ ] 7. Full: creatures
- [ ] 8. A "Download the full game" button on the web version (once there is a download to point at)
- [ ] 9. Final checks: npm test, tools/rpg-smoke.js in both tiers, before/after pictures

Waiting on Isaac: putting it on the live site (main), publishing the downloads, the VR code from his Mac.
