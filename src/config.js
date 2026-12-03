// Public configuration. The Supabase publishable key is public by design (Realtime Broadcast + Presence; the tables
// sulam_* are protected by RLS). Project: super-ramla-lod (shared Supabase project, same as מרוץ ויקי).
export const SUPABASE_URL = 'https://qyrbslobnelwdipguihs.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_8RobbG3zeN8jSGCWHEwDYA_sKfcQ6km';

export const SITE_URL = 'https://israelb014.github.io/sulam-milim/';
export const REPO = 'israelb014/sulam-milim';
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;
export const ASSET = {
  apk: `https://github.com/${REPO}/releases/latest/download/sulam-milim.apk`,
  exe: `https://github.com/${REPO}/releases/latest/download/sulam-milim-setup.exe`,
  deb: `https://github.com/${REPO}/releases/latest/download/sulam-milim.deb`,
  appimage: `https://github.com/${REPO}/releases/latest/download/sulam-milim.AppImage`,
};
export const MAX_PLAYERS = 5;
