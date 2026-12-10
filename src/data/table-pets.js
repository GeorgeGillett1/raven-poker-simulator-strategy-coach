export const PROFILE_PETS = {
  human: "gengar", shark: "charizard", fox: "zoroark", goone: "rayquaza",
  owl: "mewtwo", carrel: "lucario", station: "umbreon", rock: "tyranitar", sentinel: "garchomp",
};
export const PET_NAMES = Object.fromEntries(Object.values(PROFILE_PETS).map(id => [id, id[0].toUpperCase() + id.slice(1)]));
export const DEFAULT_PROFILES = ["rock", "fox", "shark", "owl", "carrel", "goone", "station", "sentinel"];

// Clockwise from the learner at the bottom: left edge, top, right edge.
const POSITIONS = {
  2: [[50,80],[50,18]],
  3: [[50,80],[19,27],[81,27]],
  4: [[50,80],[13,46],[50,18],[87,46]],
  5: [[50,80],[12,47],[31,18],[69,18],[88,47]],
  6: [[50,81],[16,67],[17,29],[50,17],[83,29],[84,67]],
  7: [[50,81],[18,70],[12,40],[32,17],[68,17],[88,40],[82,70]],
  8: [[50,81],[22,75],[11,48],[23,20],[50,16],[77,20],[89,48],[78,75]],
  9: [[50,82],[24,77],[11,54],[17,29],[37,16],[63,16],[83,29],[89,54],[76,77]],
};
export function seatPoint(count, seat) {
  const [x, y] = POSITIONS[count]?.[seat] || [50,80];
  return { x, y };
}
export function betPoint(count, seat) {
  const { x, y } = seatPoint(count, seat);
  // Bets sit inside the rail; the collection point is above the board.
  return { x: 50 + (x - 50) * 0.71, y: 47 + (y - 47) * 0.61 };
}
