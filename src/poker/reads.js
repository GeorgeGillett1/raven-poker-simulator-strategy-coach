// Counts describe observed opportunities, not hidden strategy parameters.
export function responseContext(street, opponents, fraction) {
  return `${street}:${opponents === 1 ? "heads-up" : "multiway"}:${fraction <= 0.4 ? "small" : fraction <= 1 ? "medium" : "large"}`;
}

export function wilsonInterval(successes, total) {
  if (!total) return [0, 1];
  const z = 1.96, p = successes / total, d = 1 + z * z / total;
  const middle = (p + z * z / (2 * total)) / d;
  const spread = z * Math.sqrt(p * (1 - p) / total + z * z / (4 * total * total)) / d;
  return [Math.max(0, middle - spread), Math.min(1, middle + spread)];
}

export function recordResponses(previous = {}, actions = [], seat) {
  const responses = structuredClone(previous);
  for (const a of actions) {
    if (a.id !== seat || a.street === "preflop" || !(a.facing > 0) || !a.responseContext) continue;
    const bucket = responses[a.responseContext] ||= { opportunities: 0, folds: 0, calls: 0, raises: 0 };
    bucket.opportunities++;
    if (a.type === "fold") bucket.folds++;
    if (a.type === "call") bucket.calls++;
    if (a.type === "raise") bucket.raises++;
  }
  return responses;
}

export function foldEvidence(stats, name, context) {
  const sample = stats?.[name]?.responses?.[context];
  if (!sample || sample.opportunities < 20) return null;
  const [lower, upper] = wilsonInterval(sample.folds, sample.opportunities);
  return { ...sample, lower, upper, rate: sample.folds / sample.opportunities, name, context };
}
