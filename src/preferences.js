export const DEFAULT_PREFS = {
  difficulty: 3,
  hints: true,
  equity: true,
  hud: true,
  showBB: false,
  style: "solid",
  sound: false,
  speed: 3000,
  paceVersion: 2,
  autoDeal: false,
  reducedMotion: false,
};

export function restorePreferences(saved = {}) {
  const prefs = { ...DEFAULT_PREFS, ...saved };
  // Upgrade old pace presets once, including sessions already saved on this device.
  if (saved.paceVersion !== 2) {
    prefs.speed = { 300: 1000, 1000: 3000, 1700: 5000 }[saved.speed]
      ?? saved.speed ?? DEFAULT_PREFS.speed;
  }
  prefs.difficulty = Math.max(1, Math.min(5, Math.round(Number(prefs.difficulty) || 3)));
  prefs.paceVersion = 2;
  return prefs;
}
