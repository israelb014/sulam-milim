// Moves every device between lobby / game / race / round results when the host changes the room phase.
import { go, currentRoute } from './lib/router.js';
import { toast } from './lib/ui.js';
import { ctx } from './app.js';
import { play } from './lib/sound.js';
import { t } from './lib/i18n.js';

const attached = new WeakSet();
export function attachRoom(room) {
  if (attached.has(room)) return;
  attached.add(room);
  room.on((type, data) => {
    if (ctx.room !== room) return;
    const path = currentRoute()?.path;
    if (type === 'phase') {
      if (data === 'playing') {
        if (room.inRound) { if (path !== '/play') go('/play', { replace: true, query: { mp: '1', r: room.round.id } }); else if (currentRoute()?.query?.r !== room.round.id) go('/play', { replace: true, query: { mp: '1', r: room.round.id } }); }
        else if (path !== '/race') go('/race', { replace: true });
      } else if (data === 'results') {
        if (path !== '/round') go('/round', { replace: true });
      } else if (data === 'lobby') {
        if (path !== '/room' && path !== '/create') go('/room', { replace: true, query: { code: room.code } });
      }
    } else if (type === 'full') {
      room.leave().then(() => { if (ctx.room === room) ctx.room = null; go('/join', { replace: true, query: { code: room.code, err: 'full' } }); });
    } else if (type === 'host-changed') {
      if (room.isHost) toast(t('rm.youHost'));
      else toast(t('rm.hostChanged'));
    } else if (type === 'joined') {
      play('join');
      for (const p of data) toast(t('rm.joined', { name: room.label(p) }));
    }
  });
}
