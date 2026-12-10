/** Heuristic starting-hand strength, not a solver chart or a real player's range. */
export function preflopStrength(hole) {
  const values = hole.map((card) => "23456789TJQKA".indexOf(card[0]) + 2).sort((a, b) => b - a);
  const [a, b] = values;
  if (a === b) return Math.min(1, 0.56 + (a - 2) * 0.036);
  const suited = hole[0][1] === hole[1][1];
  const gap = a - b - 1;
  let score = a * 0.036 + b * 0.022 - 0.19;
  if (suited) score += 0.075;
  if (gap === 0) score += 0.055;
  else if (gap === 1) score += 0.025;
  else score -= Math.min(0.11, gap * 0.02);
  if (a === 14) score += 0.045;
  if (a === 14 && b <= 5 && suited) score += 0.035;
  if (a >= 11 && b >= 10) score += 0.05;
  return Math.max(0.05, Math.min(0.99, score));
}

