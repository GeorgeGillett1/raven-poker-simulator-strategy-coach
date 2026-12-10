import { wilsonInterval, responseContext } from "./reads.js";

// Authored practice tiers, not ratings or replicas of professional ability.
export const DIFFICULTIES = [
  { level: 1, label: "Starter", samples: 60, range: "random", noise: 0.12, minReads: Infinity, description: "Simple hand selection and showdown estimates. No learned reads; more marginal calls." },
  { level: 2, label: "Learning", samples: 100, range: "preflop", noise: 0.075, minReads: Infinity, description: "Position, price and starting ranges. No adjustments to your past hands." },
  { level: 3, label: "Club", samples: 160, range: "actions", noise: 0.035, minReads: 40, description: "Uses the betting line and draws; cautious adjustments after 40 comparable responses." },
  { level: 4, label: "Advanced", samples: 240, range: "actions", noise: 0.015, minReads: 30, description: "More precise sampling, better bluff selection and reads after 30 comparable responses." },
  { level: 5, label: "Expert practice", samples: 360, range: "actions", noise: 0, minReads: 20, description: "Full heuristic reasoning and evidence-based adjustments after 20 comparable responses. Not a solved or professional-strength AI." },
];
export const difficultyFor = (level = 3) => DIFFICULTIES[Math.max(0, Math.min(4, Math.round(Number(level) || 3) - 1))];

/** Reads use public responses in comparable street/player-count/size buckets.
 * Both bounds must clear a meaningful threshold; a few folds aren't a read. */
export function responseRead(view, level, fraction) {
  const rivals = view.players.filter(p => p.id !== view.actor && !p.folded);
  if (rivals.length !== 1 || view.street === "preflop") return null;
  const config = difficultyFor(level);
  const context = responseContext(view.street, 1, fraction);
  const sample = view.opponentMemory?.[rivals[0].id]?.responses?.[context];
  if (!sample || sample.opportunities < config.minReads) return null;
  const [lower, upper] = wilsonInterval(sample.folds, sample.opportunities);
  return { ...sample, lower, upper, context, seat: rivals[0].id,
    overfolds: lower > fraction / (1 + fraction) + 0.08,
    callsOften: upper < 0.3 };
}
