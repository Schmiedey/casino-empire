# Casino Empire

An isometric casino tycoon on the Las Vegas Strip. Place games, hire dealers, guards and janitors, keep guests happy, open the Gold Room, the Velvet Lounge and the Showroom, and work up from a Provisional Permit to a chain of three casinos. It is plain HTML, CSS and ES modules, with no build step.

Play it: https://schmiedey.github.io/casino-empire/

## Play

```sh
python3 tools/serve.py
```

Then open http://localhost:5173. Any static file server works; the game needs `http://`, not `file://`, because it uses ES modules. Fonts load from Google Fonts.

Two ways to play: **New casino** is the open-ended tycoon; **Season** is ten nights on borrowed money where you host the high rollers (comps, markers, rebates, limits, spotting card counters) and pick a card each morning.

Controls: WASD or drag to pan, wheel to zoom, R to rotate, Esc to cancel, Space to pause, 1/2/3 for speed, 4 to skip the quiet morning hours, P for photo mode, M to mute. Click a placed object, a guest or a staff member to inspect them. On a phone: pinch to zoom, two fingers to pan.

The game autosaves to the browser every in-game hour. Settings (in the office window) has volume sliders and save export/import.

## Ship it

- **Zip for itch.io or any host:** `sh tools/package.sh` writes `dist/casino-empire.zip` (about 10 MB) containing only the playable files.
- **GitHub Pages:** push to `main`; `.github/workflows/pages.yml` publishes the site. Turn on Pages with the "GitHub Actions" source in the repository settings first.

## Develop

- `CLAUDE.md` holds the full design spec and every balance decision.
- Balance test: `node tools/balance.mjs <bot|slots|slots-cage|tables> [days] [seed]` runs the real simulation headlessly; `node tools/sweep.mjs` runs many seeds. Results vary run to run, so judge changes over several seeds.
- Soak test: start a game in the browser, then run `(await import('/tools/soak.js')).runSoak({ days: 30, seed: 1 })` in the console. The same bot plays the real page, answers every card, opens every panel daily, and reports errors and how often the clock was stopped. Add `chain: true, days: 260` to play through all three casinos. `tools/sweep.html?seeds=1,2,3,4,5,6&days=70` runs it across seeds and prints a table.
- Season mode bot: `node tools/balance.mjs season <seed> host` (or `idle`) plays a whole season headlessly; compare the two over many seeds to check that hosting still matters.
- After adding or removing a module, run `node tools/preload.mjs` so index.html preloads it (`tools/package.sh` does this too).
- Art is pre-rendered in Blender by the scripts in `tools/art`: `tools/art/build_all.sh people props icons room hero`, then `python3 tools/art/pack.py` builds `assets/`. Rendered frames in `tools/art/out` are not committed.
