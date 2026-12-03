// Build of the game bundled inside the Android / desktop apps (relative paths, app target). Cross-platform
// replacement for `VITE_BASE=./ VITE_TARGET=app vite build` (Windows shells have no inline env vars).
import { build } from 'vite';
process.env.VITE_BASE = './';
process.env.VITE_TARGET = 'app';
await build({ build: { outDir: 'dist-app', emptyOutDir: true } });
