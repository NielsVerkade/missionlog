# MissionLog

MissionLog is Niels's personal to-do list. It is a claude.ai artifact with its own database.

- Artifact slug: `c5baa878-a371-4180-aff8-335cc7303c19`
- URL: https://claude.ai/artifact/RR9tj3LniMY9m9uZUD9tTi
- The page declares `db` with owner-only rules (`{path:"", read:"owner", write:"owner"}`).

## Data contract

`contract/readme.json` is the single source for the data format and the write rules. Read it before reading or changing the list with the `db_*` tools. The page copies it into the database as `meta/readme` whenever its `schemaVersion` is newer, so Claude chats elsewhere can read it too. When the format changes: update `contract/readme.json`, raise `schemaVersion`, and raise `SCHEMA` in `js/model.js` to match (a unit test checks they agree).

## Code layout

One page, several files, loaded as plain scripts in the order listed in `index.html`. All share one namespace, `window.ML`.

| File | Role |
|---|---|
| `index.html` | Markup shell and script order |
| `css/base.css` | Layout, components, responsive rules |
| `css/themes.css` | The four themes (Pebble, Meadow, Lagoon, Sunset) |
| `js/util.js` | `$`, `esc`, localStorage helper, runtime state (`ML.state`) |
| `js/model.js` | Pure logic: due stages, sections, ordering, archive selection. Also runs in Node |
| `js/store.js` | The only code that talks to the database: subscriptions, offline write queue |
| `js/archive.js` | Moves old done to-dos into `archive/YYYY-MM`; archive list and restore |
| `js/contract.js` | Syncs `contract/readme.json` into `meta/readme` |
| `js/backup.js` | Backup download (`downloads` capability) and restore from a picked file (merge or replace) |
| `js/ui/*.js` | Sheets and toast, list rendering, actions, drag reorder, preferences |
| `js/app.js` | Event wiring, folder routing (`#f-<id>`), start-up |

Theme is stored per device (localStorage). Due-date days and archive days are shared (`settings/prefs`).

## Publishing

Publish with `publish_files`, slug above, `mode: "replace"`, listing `index.html`, `css/*`, `js/**` and `contract/readme.json`. Never publish `test/` or this file.

## Git

Branch `main`, pushed to `git@github.com:NielsVerkade/missionlog.git` over SSH (account authentication key). The first commit is the last single-file version: to roll back the artifact, publish `index.html` from that commit with `mode: "replace"`. Commit after each change that gets published, so the repo matches what is live.

## Testing

- Unit tests: `node --test "test/*.test.js"`
- In the browser: serve a copy of the folder (macOS blocks serving straight from Documents) and open `test/test.html`. It loads the real page with `test/mock-db.js`, a stand-in database with sample data. `window.__mock.fail = true` simulates being offline; `window.__mock.writes` lists every write.
