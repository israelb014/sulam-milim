# סולם מילים · Word Ladder

A word-ladder game in **Hebrew and English**. Change one letter at a time and climb from the start word to the target – every rung must be a real word.

משחק סולם מילים בעברית ובאנגלית: מחליפים אות אחת בכל צעד ומטפסים ממילת ההתחלה עד מילת המטרה.

**Play:** https://israelb014.github.io/sulam-milim/ · **Download:** https://israelb014.github.io/sulam-milim/download/

## Features
- **Daily puzzle** – the same for everyone, with a streak; a separate daily puzzle per language.
- **Levels** – 40 levels each for 3, 4 and 5 letters, up to 3 stars per level; random puzzles by difficulty (easy 3–4, medium 5–6, hard 7+ steps).
- **Hints and the shortest solution** – BFS over the one-letter-change word graph, through everyday words only.
- **Play with friends** – rooms for up to 5 players with a 4-letter code or invite link, live race, podium and running totals, walkie-talkie voice messages and reactions.
- **Sounds and vibration**, an optional timer, offline play (the dictionaries ship with the app), automatic updates.
- **Platforms** – web (GitHub Pages, installable PWA), Android APK, Windows installer, Linux .deb / AppImage.

## Languages
| | Hebrew (default) | English |
|---|---|---|
| Interface | Hebrew, right-to-left | English, left-to-right |
| Legal moves | Hspell, every inflected form | ENABLE word list (public domain) |
| Start / target words | frequent everyday words (FrequencyWords) | the 10,000 most common words (google-10000-english) ∩ ENABLE |
| Hints / shortest path | hand-cleaned common list (`scripts/dict/rare-he.txt`) | hand-cleaned common list (`scripts/dict/rare-en.txt`) |
| Blocklist | `scripts/dict/blocklist-he.txt` | `scripts/dict/profanity-en.txt` (LDNOOBW, CC-BY-4.0) + `blocklist-en.txt` |
| Keyboard | Israeli layout (final letters automatic) | QWERTY, capitals, any case from a physical keyboard |

Switch with the **עב / EN** toggle on the home screen or under **Settings → Language**; the choice is remembered on the device. In a room, the host picks the room language and everyone in the room plays (and sees the screens) in it; scores are kept per language. UI strings live in `src/i18n/he.js` and `src/i18n/en.js`.

## Development
```bash
npm install
npm run dev          # http://localhost:5173/sulam-milim/
npm run test:unit    # dictionaries, word graph, BFS, generator, English mode
npm run test:e2e     # Playwright (mobile + desktop, simulated multiplayer)
npm run build
```
Dictionaries are prebuilt and committed (`public/dict/`). To rebuild them: `scripts/fetch-en-sources.sh <dir>` downloads the English sources, then `python3 scripts/build-dict.py <dir> public/dict` and `npm run levels` (see the comments in those scripts).

Releases: bump `version` in `package.json` and `desktop/package.json`, add an entry to `public/data/changelog.json` and push to `main` – the release workflow builds every platform and the apps update themselves. Project status (Hebrew): [STATUS.md](STATUS.md).
