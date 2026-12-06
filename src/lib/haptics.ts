// Short vibrations on Android phones (iPhones ignore them): a light tick, and a double pulse when
// something is finished.
export function haptic(kind: 'tick' | 'done' = 'tick') {
  try {
    navigator.vibrate?.(kind === 'done' ? [14, 60, 24] : 10)
  } catch {
    /* not supported */
  }
}
