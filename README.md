# Cool2r

Quick quiz games for learning, as a static web app. Play it at **https://wild-strawberries.github.io/cool2r/**. On a phone you can add it to the home screen and it opens like an app (and works offline after the first visit).

## Layout

```
index.html            Home page: the list of topics (edit TOPICS to add one)
manifest.webmanifest  App name, icons and colours for "Add to Home Screen"
sw.js                 Service worker: offline cache (bump VERSION when publishing changes)
icons/                App icons
geography/            Geography quiz (see geography/README.md)
```

## Adding a topic (music, etc.)

1. Make a folder, e.g. `music/`, with its own `index.html` (copy the `<head>` lines from `geography/index.html` for the manifest, icons and service worker).
2. Add it to `TOPICS` in `index.html`.
3. Add its main files to `PRECACHE` in `sw.js` and bump `VERSION`.

No build step: GitHub Pages serves the files as they are. To try it locally, run `python3 -m http.server` in this folder and open http://localhost:8000.

## Credits

Geography contains information from [mledoze/countries](https://github.com/mledoze/countries), made available under the ODbL. Map shapes: Natural Earth (public domain) via world-atlas (ISC). National flags are in the public domain.
