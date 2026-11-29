# Cool2r Geography (game v1)

A browser quiz built on `../country-db`. Six games, nine play areas (World, All continental, All islands and six continents), five difficulty levels, "choose from 6" or "type the answer", 15 questions per round, feedback after every question and a review at the end. Best scores are kept in the browser.

## Games
| Game | Shown | Answer |
|---|---|---|
| Name the country | country highlighted on the map | name (choices or typing) |
| Find it on the map | country name | click the map |
| Name the flag | flag | name (choices or typing); the map shows the answer |
| Capital on the map | country highlighted on the map | capital (choices or typing) |
| Capital of… | country name (also highlighted) | capital (choices or typing) |
| Pick the flag | country name | pick one of 6 flags |

## Difficulty levels
Easy, Medium, Hard and Expert use a "how well known" ranking (`fame` in game-data.json: population, area, G20/G7/OECD/EU membership and a short list of famous small countries), ranked within the chosen area. Each level keeps at least 15 places where the area has them.

| Level | Places |
|---|---|
| Easy | top 30% of sovereign states |
| Medium | top 60% |
| Hard | bottom 70% (drops the easiest) |
| Expert | bottom 35% plus all territories |
| All | every sovereign state and territory |

Play areas: World, All continental (places that are not islands; Australia counts as continental), All islands (island nations and island territories), and the six continents. The two worldwide areas use the world map with everything outside the area greyed out.

Small areas overlap: South America has 12 states, so most levels give the same set there, and Oceania's levels are nearly the same.

## Choices made
- Countries too small to see or click are drawn as dots (also Tuvalu, which has no shape in the map data). Somaliland and Northern Cyprus are drawn as part of Somalia and Cyprus.
- South America has only 12 sovereign states, so its rounds are 12 questions (14 with territories).
- Typed answers ignore case and accents, accept small typos (but "Niger" is not "Nigeria", "Iran" is not "Iraq"), names in Spanish/Portuguese/French/German/Italian/Dutch, and common short forms (UK, USA, DRC, Holland, Kiev…).

## Files
- `index.html`: the whole game (no build step, no libraries). Written as an Artifact page; to run it locally, serve the folder (for example `python3 -m http.server`) and add `<!doctype html><meta charset="utf-8">` at the top if your browser shows odd characters.
- `game-data.json`: country facts for the game, built from `../country-db/countries.json`.
- `maps/<area>.json`: pre-projected SVG paths for each play area.
- `flags/`: copies of the database's SVG flags.
- `scripts/build-data.mjs`: rebuilds `game-data.json` and `maps/` (needs `world-atlas@2.0.2`, `topojson-client@3`, `d3-geo@3` from npm).

## Credits
Contains information from mledoze/countries, made available under the ODbL. Map shapes: Natural Earth (public domain) via world-atlas (ISC). National flags are in the public domain.
