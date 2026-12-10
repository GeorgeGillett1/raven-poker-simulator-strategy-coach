import { estimateEquity, estimateEquityVsRanges, estimateObservationOutcomes } from "./poker/engine.js";
self.onmessage = ({ data }) => {
  try {
    const samples = data.samples || 800;
    const random = estimateEquity(data.hole, data.board, data.opponents, samples);
    const thresholds = data.thresholds || [];
    const outcomes = data.observation ? estimateObservationOutcomes(data.observation, samples) : null;
    const range = outcomes
      ? outcomes.equity
      : thresholds.some((t) => t > 0)
      ? estimateEquityVsRanges(data.hole, data.board, thresholds, samples)
      : random;
    self.postMessage({ key: data.key, value: { random, range, samples, outcomes } });
  } catch {
    self.postMessage({ key: data.key, value: null });
  }
};
