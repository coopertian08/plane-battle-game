import { test } from "node:test";
import assert from "node:assert/strict";
import { flightInput, mouseAxis } from "../app/flight/controls.js";
import { loadSettings, rebind } from "../app/flight/settings.js";
import { saveKey } from "../app/flight/campaign.js";

test("mouse throttle and keyboard pitch coexist in separate profiles", () => {
  const prefs = loadSettings();
  assert.equal(prefs.mode, "mouse");
  assert.equal(prefs.mouse.accelerate, "KeyW");
  assert.equal(prefs.mouse.brake, "KeyS");
  assert.equal(prefs.keyboard.up, "KeyW");
  assert.equal(prefs.keyboard.down, "KeyS");
  for (const map of [prefs.keyboard, prefs.mouse]) {
    assert.equal(map.missile, "KeyR");
    assert.ok(!Object.values(map).includes("KeyF"));
    assert.equal(new Set(Object.values(map)).size, Object.keys(map).length);
  }
  assert.notEqual(saveKey, "plane-battle-3d-v1");
});
test("remapping swaps conflicting keys and persists only in its profile", () => {
  const prefs = loadSettings();
  assert.ok(rebind(prefs.mouse, "missile", "KeyW"));
  assert.equal(prefs.mouse.accelerate, "KeyR");
  assert.equal(prefs.keyboard.missile, "KeyR");
  assert.equal(rebind(prefs.mouse, "up", "Escape"), false);
  assert.deepEqual(loadSettings(JSON.stringify(prefs)), prefs);
  assert.deepEqual(loadSettings("broken"), loadSettings());
  assert.equal(loadSettings('{"volume":0,"shake":0}').shake, 0);
});
test("pitch, banks, sharp turns and axial roll are independent", () => {
  const input = (action) => flightInput((k) => Number(k === action), 0, 0);
  assert.equal(input("up").pull, 1);
  assert.equal(input("down").pull, -1);
  assert.ok(input("hardLeft").yaw > input("left").yaw && input("left").yaw > 0);
  assert.ok(
    input("hardRight").bank < input("right").bank && input("right").bank < 0,
  );
  assert.equal(input("rollLeft").roll, 1);
  assert.equal(input("rollRight").roll, -1);
  assert.equal(input("rollRight").yaw, 0);
  assert.equal(mouseAxis(0.02), 0);
  assert.equal(mouseAxis(1), 1);
  assert.deepEqual(
    flightInput(() => 0, 1, -1),
    { yaw: -0.63, bank: -0.73, pull: -1, roll: 0 },
  );
});

import { Quaternion, Vector3 } from "three";
import { attitude } from "../app/flight/controls.js";
test("continuous local pitch crosses both poles twice without a forced roll", () => {
  for (const pull of [-1, 1]) {
    const p = { q: new Quaternion(), roll: 0, bank: 0, pitch: pull, yaw: 0 };
    for (let i = 1; i <= 1440; i++) {
      attitude(
        p,
        { pull, roll: 0, bank: 0, yaw: 0 },
        1,
        2.2,
        (2 * Math.PI) / (720 * 0.73),
      );
      const f = new Vector3(0, 0, -1).applyQuaternion(p.q);
      const up = new Vector3(0, 1, 0).applyQuaternion(p.q);
      const angle = (i * Math.PI) / 360;
      assert.ok(Math.abs(f.y - pull * Math.sin(angle)) < 1e-6);
      assert.ok(Math.abs(up.y - Math.cos(angle)) < 1e-6);
      assert.ok(Math.abs(p.roll) < 1e-6);
    }
  }
});
