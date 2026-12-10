import React from "react";
import { PROFILE_PETS, PET_NAMES } from "../data/table-pets.js";

// Downloaded originals: 8 columns × 9 rows, 192 × 208 px per frame.
export function PlayerSprite({ profile = "human", active = false, winner = false, paused = false }) {
  const pet = PROFILE_PETS[profile] || "mewtwo";
  const row = winner ? 4 : active ? 6 : 0, frames = winner ? 5 : 6;
  return <span role="img" aria-label={`${PET_NAMES[pet]} pet`} className={`player-sprite ${paused ? "still" : ""}`}
    style={{ backgroundImage: `url("/pets/players/${pet}.png")`, backgroundPositionY: `${row / 8 * 100}%`,
      "--pet-frames": frames, "--pet-end": `${frames / 7 * 100}%` }} />;
}
