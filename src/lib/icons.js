// Inline SVG icons (stroke icons on a 24×24 grid). No emoji, no icon fonts, no CDNs.
import { t } from './i18n.js';
const P = {
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-6.8 0-3.6-2.4-5.6-3.7-8.2-.4 1.6-1.2 2.6-2.3 3.2C13.3 6.6 11.5 4 9 2.5c.3 3-1.4 5-2.8 6.9C5 11 5 12.6 5 15.2 5 19.2 8 22 12 22z"/><path d="M12 22c-1.8 0-3-1.3-3-3 0-1.9 1.6-2.9 2.3-4.6.9 1 3.7 2.5 3.7 4.6 0 1.7-1.2 3-3 3z"/>',
  star: '<path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.7" r="1.3" fill="currentColor"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7"/><circle cx="12" cy="15.7" r="1.3" fill="currentColor"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.8.6 1 1.4 1 2.4h6c0-1 .2-1.8 1-2.4a6.5 6.5 0 0 0-4-11.6z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="m8.5 13.5 7 4M15.5 6.5l-7 4"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3 6 9 7 9-7"/>',
  mic: '<rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/>',
  micOff: '<path d="M15.5 10V6a3.5 3.5 0 0 0-6.6-1.6M8.5 8.5V11a3.5 3.5 0 0 0 5.4 2.9"/><path d="M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.5 2.6M12 18v3.5M3 3l18 18"/>',
  smile: '<circle cx="12" cy="12" r="9.5"/><path d="M8 14.5a4.8 4.8 0 0 0 8 0"/><circle cx="9" cy="9.5" r=".8" fill="currentColor"/><circle cx="15" cy="9.5" r=".8" fill="currentColor"/>',
  volume: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  volumeOff: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  vibrate: '<rect x="7.5" y="3" width="9" height="18" rx="2"/><path d="M3.5 8v8M20.5 8v8M1 10v4M23 10v4"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.8 6 3.8 9.5s-1.2 6.8-3.8 9.5c-2.6-2.7-3.8-6-3.8-9.5S9.4 5.2 12 2.5z"/>',
  timer: '<circle cx="12" cy="13.5" r="8"/><path d="M12 9.5v4l2.5 2.5M9.5 2.5h5M19 6.5l1.5-1.5"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  chevronLeft: '<path d="m15 5-7 7 7 7"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  door: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><circle cx="14.5" cy="12.5" r=".9" fill="currentColor"/>',
  refresh: '<path d="M20 11.5A8 8 0 0 0 5.6 7M4 12.5A8 8 0 0 0 18.4 17"/><path d="M5 3.5V7.5h4M19 20.5v-4h-4"/>',
  download: '<path d="M12 3.5v12M7 11l5 5 5-5M4.5 20.5h15"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".7" fill="currentColor"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  backspace: '<path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="m12 9 6 6M18 9l-6 6"/>',
  enter: '<path d="M20 5v6a3 3 0 0 1-3 3H5"/><path d="m9 18-4-4 4-4"/>',
  ladder: '<path d="M7 2v20M17 2v20M7 6h10M7 10.5h10M7 15h10M7 19.5h10"/>',
  map: '<path d="m9 4-6 2.5v14L9 18l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v14M15 6.5v14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  logout: '<path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10M15 16l4-4-4-4M19 12H9"/>',
  wifiOff: '<path d="M2.5 8.8A15 15 0 0 1 8 5.7M12 5a15 15 0 0 1 9.5 3.8"/><path d="M5.5 12.2A10 10 0 0 1 10 9.6M14.8 10a10 10 0 0 1 3.7 2.2"/><path d="M8.8 15.6a5 5 0 0 1 6.4 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/><path d="m3 3 18 18"/>',
  android: '<path d="M5 10v6.5M19 10v6.5M7 9h10v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM9 19v2.5M15 19v2.5"/><path d="M7.5 8.5a4.5 4.5 0 0 1 9 0M8.5 3.5l1.2 2M15.5 3.5l-1.2 2"/>',
  windows: '<path d="M3 5.5 10.5 4.5v7H3zM12 4.3 21 3v8.5h-9zM3 12.5h7.5v7L3 18.5zM12 12.5h9V21l-9-1.3z"/>',
  linux: '<path d="M12 3c-2.2 0-3.2 2-3.2 4.3 0 1.8-.8 2.8-2 4.7-1.2 2-1.8 4-1 5.4.9 1.7 3 1.9 4.2 1.4M12 3c2.2 0 3.2 2 3.2 4.3 0 1.8.8 2.8 2 4.7 1.2 2 1.8 4 1 5.4-.9 1.7-3 1.9-4.2 1.4"/><path d="M8.5 19.3c-.5 1.5.4 2.2 3.5 2.2s4-.7 3.5-2.2"/><circle cx="10.5" cy="8" r=".6" fill="currentColor"/><circle cx="13.5" cy="8" r=".6" fill="currentColor"/>',
};

// Filled brand marks (share sheet)
const BRAND = {
  whatsapp: '<path fill="currentColor" d="M12 2.2a9.8 9.8 0 0 0-8.4 14.8L2.3 21.8l4.9-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.9c-1.5 0-3-.4-4.3-1.2l-.3-.2-2.9.8.8-2.8-.2-.3a8.1 8.1 0 1 1 6.9 3.7zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/>',
  telegram: '<path fill="currentColor" d="M21.6 3.6 2.9 10.8c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.8-.4l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8l3.2-15.1c.3-1.3-.5-1.9-1.7-1.3zM8.9 13.6l9.2-5.8c.4-.3.8-.1.5.2l-7.8 7.1-.3 3.4z"/>',
};

// Reactions (rooms): small colourful drawings
const REACT = {
  thumbs: '<path fill="#FFC24A" stroke="#8A5A12" stroke-width="1.2" stroke-linejoin="round" d="M7 10.5 11 3c1.4 0 2.4 1.2 2.1 2.6L12.5 9h5.2a2 2 0 0 1 2 2.4l-1.3 7A2 2 0 0 1 16.4 20H7z"/><rect x="3" y="10" width="4" height="10.5" rx="1" fill="#E89A2C" stroke="#8A5A12" stroke-width="1.2"/>',
  laugh: '<circle cx="12" cy="12" r="10" fill="#FFC24A" stroke="#8A5A12" stroke-width="1.2"/><path d="M7 13h10a5 5 0 0 1-10 0z" fill="#5A2A0C"/><path d="M7 9.5 9.5 8M17 9.5 14.5 8" stroke="#5A2A0C" stroke-width="1.6" stroke-linecap="round"/>',
  fire: '<path fill="#FF7A2F" stroke="#9A3A0A" stroke-width="1.1" d="M12 22c4 0 7-2.8 7-6.8 0-3.6-2.4-5.6-3.7-8.2-.4 1.6-1.2 2.6-2.3 3.2C13.3 6.6 11.5 4 9 2.5c.3 3-1.4 5-2.8 6.9C5 11 5 12.6 5 15.2 5 19.2 8 22 12 22z"/><path fill="#FFD25A" d="M12 22c-1.8 0-3-1.3-3-3 0-1.9 1.6-2.9 2.3-4.6.9 1 3.7 2.5 3.7 4.6 0 1.7-1.2 3-3 3z"/>',
  wow: '<circle cx="12" cy="12" r="10" fill="#FFC24A" stroke="#8A5A12" stroke-width="1.2"/><ellipse cx="12" cy="15.5" rx="2.3" ry="3" fill="#5A2A0C"/><circle cx="8.5" cy="9" r="1.4" fill="#5A2A0C"/><circle cx="15.5" cy="9" r="1.4" fill="#5A2A0C"/>',
  clap: '<path fill="#FFC24A" stroke="#8A5A12" stroke-width="1.2" stroke-linejoin="round" d="m6.5 13 4-6.5a1.4 1.4 0 0 1 2.4 1.4l-1.6 2.6 4.4-6.2a1.4 1.4 0 1 1 2.3 1.6l-3.1 4.6 3.5-4a1.4 1.4 0 0 1 2.1 1.8l-4.7 6.2A6 6 0 0 1 6.5 13z"/><path d="M4 7.5 2.5 6M5.5 5 5 3M8 4.5 8.5 2.5" stroke="#FF7A2F" stroke-width="1.5" stroke-linecap="round"/>',
  turtle: '<ellipse cx="11" cy="14" rx="7" ry="4.6" fill="#3BB273" stroke="#1E6B43" stroke-width="1.2"/><path d="M6 14h10M9 10.5v7M13 10.5v7" stroke="#1E6B43" stroke-width="1"/><circle cx="19.5" cy="12.5" r="2.4" fill="#7ED6A0" stroke="#1E6B43" stroke-width="1.1"/><path d="M6 18.2v2M15 18.2v2" stroke="#1E6B43" stroke-width="2" stroke-linecap="round"/>',
};

export function icon(name, { size = 22, cls = '', stroke = 2 } = {}) {
  if (BRAND[name]) return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${BRAND[name]}</svg>`;
  if (REACT[name]) return `<svg class="ic react-ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${REACT[name]}</svg>`;
  const fill = name === 'star' || name === 'play' || name === 'crown' ? 'currentColor' : 'none';
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export const hasIcon = (n) => !!(P[n] || BRAND[n] || REACT[n]);

/** Row of 3 stars: `n` filled. */
export function stars(n, { size = 18, cls = '' } = {}) {
  return `<span class="stars ${cls}" aria-label="${t('c.stars', { n })}">${[0, 1, 2].map((i) => `<span class="st ${i < n ? 'on' : ''}">${icon('star', { size })}</span>`).join('')}</span>`;
}
