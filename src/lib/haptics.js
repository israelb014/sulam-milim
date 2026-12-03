// Vibration matched to the sounds (Android app: Capacitor Haptics; browsers: navigator.vibrate where supported).
// Off when the "רטט" setting is off (remembered in localStorage by the store).
import { state } from './store.js';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

// kind → native haptic + web pattern (ms). Short and light; only wins and errors are noticeable.
const KINDS = {
  light:   { impact: ImpactStyle.Light,  web: 8 },              // typing a letter, UI
  medium:  { impact: ImpactStyle.Medium, web: 18 },             // accepted word, undo, hint
  heavy:   { impact: ImpactStyle.Heavy,  web: 30 },             // "go!"
  tick:    { impact: ImpactStyle.Light,  web: 6 },              // timer ticks, countdown
  error:   { notify: NotificationType.Error,   web: [45, 50, 70] },
  success: { notify: NotificationType.Success, web: [30, 50, 60] },
  perfect: { pattern: [ImpactStyle.Medium, ImpactStyle.Light, ImpactStyle.Heavy], web: [30, 40, 30, 40, 90] },
  finish:  { impact: ImpactStyle.Light,  web: [12, 60, 12] },   // another player finished
};

export function vibrate(kind = 'light') {
  if (!state.settings?.vibration) return;
  const k = KINDS[kind] || KINDS.light;
  try {
    if (Capacitor.isNativePlatform()) {
      if (k.notify) Haptics.notification({ type: k.notify });
      else if (k.pattern) k.pattern.forEach((style, i) => setTimeout(() => Haptics.impact({ style }), i * 110));
      else if (kind === 'finish') { Haptics.impact({ style: k.impact }); setTimeout(() => Haptics.impact({ style: k.impact }), 90); }
      else Haptics.impact({ style: k.impact });
    } else if (navigator.vibrate) {
      navigator.vibrate(k.web);
    }
  } catch {}
}
