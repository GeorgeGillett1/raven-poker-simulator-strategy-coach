import test from "node:test";
import assert from "node:assert/strict";
import { restorePreferences } from "../src/preferences.js";

test("new and saved tables use a slower opponent pace without losing preferences", () => {
  assert.equal(restorePreferences().speed, 3000);
  for (const [oldSpeed, newSpeed] of [[300, 1000], [1000, 3000], [1700, 5000]]) {
    const saved = { speed: oldSpeed, sound: true, showBB: true };
    const restored = restorePreferences(saved);
    assert.equal(restored.speed, newSpeed);
    assert.equal(restored.sound, true);
    assert.equal(restored.showBB, true);
    assert.equal(saved.speed, oldSpeed, "saved input is immutable");
    assert.deepEqual(restorePreferences(restored), restored, "migration happens only once");
  }
  assert.equal(restorePreferences({ speed: 1000, paceVersion: 2 }).speed, 1000,
    "an explicitly chosen pace survives a reload");
});
