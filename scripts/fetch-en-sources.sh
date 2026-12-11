#!/usr/bin/env bash
# Downloads the English word sources used by scripts/build-dict.py into <dir> (dev / build time only – the app never
# fetches a dictionary at runtime; the filtered result is committed under public/dict/).
#   enable1.txt               ENABLE word list (public domain) – every legal move
#   google-10000-english.txt  first20hours/google-10000-english (Google Trillion Word Corpus frequency) – start/target words
# The profanity blocklist is committed in scripts/dict/profanity-en.txt (LDNOOBW, CC-BY-4.0).
# The Hebrew sources and en_50k.txt (FrequencyWords, CC-BY-SA-4.0) are described in scripts/build-dict.py.
set -euo pipefail
dir="${1:?usage: fetch-en-sources.sh <dir>}"
mkdir -p "$dir"
curl -fsSL https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt -o "$dir/enable1.txt"
curl -fsSL https://raw.githubusercontent.com/first20hours/google-10000-english/master/google-10000-english.txt -o "$dir/google-10000-english.txt"
[ -f "$dir/en_50k.txt" ] || curl -fsSL https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt -o "$dir/en_50k.txt"
wc -l "$dir"/enable1.txt "$dir"/google-10000-english.txt
