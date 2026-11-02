# Casino Empire

An isometric casino tycoon set in Las Vegas, 1962. Place games, hire dealers, guards and janitors, keep guests happy and work up from a Provisional Permit to a full Casino Empire. It is plain HTML, CSS and ES modules, with no build step.

## Play

```sh
python3 tools/serve.py
```

Then open http://localhost:5173. Any static file server works; the game needs `http://`, not `file://`, because it uses ES modules. Fonts load from Google Fonts.

Controls: WASD or drag to pan, wheel to zoom, R to rotate, Esc to cancel, Space to pause, 1/2/3 for speed, M to mute, click a placed object to inspect it.

The game autosaves to the browser every in-game hour. Settings (in the office window) has volume sliders and save export/import.

## Ship it

- **Zip for itch.io or any host:** `sh tools/package.sh` writes `dist/casino-empire.zip` (about 5 MB) containing only the playable files.
- **GitHub Pages:** push to `main`; `.github/workflows/pages.yml` publishes the site. Turn on Pages with the "GitHub Actions" source in the repository settings first.

## Develop

- `CLAUDE.md` holds the full design spec and every balance decision.
- Balance test: `node tools/balance.mjs <bot|slots|slots-cage|tables> [days]` runs the real simulation headlessly. Results vary run to run, so judge changes over several `bot` runs.
- Art is pre-rendered in Blender by the scripts in `tools/art`: `tools/art/build_all.sh people props icons room hero`, then `python3 tools/art/pack.py` builds `assets/`. Rendered frames in `tools/art/out` are not committed.
