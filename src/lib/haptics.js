import { state } from './store.js';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
/** Vibration (can be turned off in the settings). kinds: light | medium | success | error */
export function vibrate(kind = 'light') {
  if (!state.settings?.vibration) return;
  try {
    if (Capacitor.isNativePlatform()) {
      if (kind === 'success' || kind === 'error') Haptics.vibrate({ duration: kind === 'success' ? 120 : 220 });
      else Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
    } else if (navigator.vibrate) {
      navigator.vibrate(kind === 'success' ? [40, 60, 80] : kind === 'error' ? [60, 40, 90] : 10);
    }
  } catch {}
}
