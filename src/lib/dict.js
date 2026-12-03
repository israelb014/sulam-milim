// Loads the bundled dictionaries (public/dict/<lang>-<n>.txt) – they ship with the app and the web version caches
// them for offline play (service worker).
import { parseDict } from './ladder.js';
const cache = new Map();
export function loadDict(lang, n) {
  const key = `${lang}-${n}`;
  if (!cache.has(key)) {
    cache.set(key, fetch(`${import.meta.env.BASE_URL}dict/${key}.txt`).then((r) => {
      if (!r.ok) throw new Error(`dict ${key}: ${r.status}`);
      return r.text();
    }).then(parseDict).catch((e) => { cache.delete(key); throw e; }));
  }
  return cache.get(key);
}
const json = new Map();
export function loadJSON(name) {
  if (!json.has(name)) json.set(name, fetch(`${import.meta.env.BASE_URL}data/${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }).catch((e) => { json.delete(name); throw e; }));
  return json.get(name);
}
