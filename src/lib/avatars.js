// 12 drawn avatars (inline SVG): background, skin, hair style and colour. Same index → same face on every device.
const BG = ['#E4572E', '#2E86AB', '#7B2CBF', '#3BB273', '#F2A541', '#D7263D', '#1B998B', '#5C6BC0', '#C2185B', '#8D6E63', '#00897B', '#F06292'];
const SKIN = ['#F5D0B0', '#E8B48F', '#C68B62', '#8D5A3B', '#F2C7A5', '#A86F4C'];
const HAIR = ['#2B1B10', '#5A3A1E', '#A0522D', '#E1B44C', '#1A1A1A', '#7A4A2A'];
export const AVATAR_COUNT = 12;

export function avatar(i, { size = 48, cls = '' } = {}) {
  const n = ((Number(i) || 0) % AVATAR_COUNT + AVATAR_COUNT) % AVATAR_COUNT;
  const bg = BG[n], skin = SKIN[n % SKIN.length], hair = HAIR[(n * 5) % HAIR.length];
  const style = n % 4;
  const hairPath = [
    'M14 22c0-8 4.5-12 10-12s10 4 10 12c-2-4-5-6-10-6s-8 2-10 6z',                              // short
    'M12 30c-1-12 4-20 12-20s13 8 12 20l-3-1c0-7-3-12-9-12s-9 5-9 12z',                         // long
    'M14 21c1-7 5-11 10-11 6 0 10 4 10 11-3-1-6-4-7-7-2 4-7 6-13 7z',                          // side part
    'M16 15a8 8 0 0 1 16 0c2 1 3 3 2 6-2-3-5-4-10-4s-8 1-10 4c-1-3 0-5 2-6z M24 6a3 3 0 1 1 0 .1z', // bun
  ][style];
  const shirt = ['#FFFFFF', '#FFE08A', '#BDE0FE', '#CDEAC0'][n % 4];
  return `<svg class="avatar ${cls}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="${bg}"/>
    <path d="M8 46a16 13 0 0 1 32 0z" fill="${shirt}" opacity=".95"/>
    <rect x="20.5" y="29" width="7" height="7" rx="3" fill="${skin}"/>
    <ellipse cx="24" cy="23" rx="9" ry="10" fill="${skin}"/>
    <path d="${hairPath}" fill="${hair}"/>
    <circle cx="20.5" cy="23.5" r="1.3" fill="#2A1A10"/><circle cx="27.5" cy="23.5" r="1.3" fill="#2A1A10"/>
    <path d="M21 28c1.8 1.6 4.2 1.6 6 0" stroke="#7A3B26" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  </svg>`;
}
export const avatarColor = (i) => BG[((Number(i) || 0) % AVATAR_COUNT + AVATAR_COUNT) % AVATAR_COUNT];
