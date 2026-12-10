import React from "react";

// Original Raven Table sheet: eight 192 px columns and eleven 208 px rows.
// Directional-look rows 9–10 are not part of these looping animations.
export const RAVEN_ANIMATIONS = Object.freeze({
  idle: { row: 0, frames: 6 },
  "running-right": { row: 1, frames: 8 },
  "running-left": { row: 2, frames: 8 },
  waving: { row: 3, frames: 4 },
  jumping: { row: 4, frames: 5 },
  failed: { row: 5, frames: 8 },
  waiting: { row: 6, frames: 6 },
  running: { row: 7, frames: 6 },
  review: { row: 8, frames: 6 },
});

export function RavenSprite({
  state = "idle",
  motion = "full",
  paused = false,
  label,
  className = "",
  size = 96,
}) {
  const animation = RAVEN_ANIMATIONS[state] || RAVEN_ANIMATIONS.idle;
  const still = paused || motion === "none" || motion === "reduced" || motion === false;
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-raven-state={state in RAVEN_ANIMATIONS ? state : "idle"}
      className={`raven-sprite raven-sprite-${animation.frames}${still ? " raven-sprite-paused" : ""} ${className}`}
      style={{
        "--raven-row": animation.row,
        "--raven-frames": animation.frames,
        "--raven-end": `${(animation.frames / 7) * 100}%`,
        width: size,
        aspectRatio: "192 / 208",
        backgroundImage: 'url("/pets/raven/spritesheet.webp")',
        backgroundSize: "800% 1100%",
        backgroundPositionY: `${animation.row * 10}%`,
        ...(still ? { animation: "none", backgroundPositionX: "0%" } : {}),
      }}
    />
  );
}
