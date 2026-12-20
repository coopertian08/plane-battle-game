import test from "node:test";
import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import { startFall, damageState } from "../app/flight/damage.js";
import {
  approachRecorder,
  descend,
  touchDown,
  afterImpact,
} from "../app/flight/crash.js";
function wreck(y) {
  const jet = new Group();
  jet.position.y = y;
  return startFall(jet, damageState("歼-8"), new Vector3(0, -60, -250));
}
test("only open water causes drag and sinking, including enemy wrecks", () => {
  for (const [sea, height, water] of [
    [true, 0, true],
    [true, 16, false],
    [false, 0, false],
    [false, 400, false],
  ]) {
    const f = wreck(height + 3);
    touchDown(f, { sea, height: () => height });
    assert.equal(f.water, water);
    assert.equal(f.obj.visible, water);
    assert.equal(afterImpact(f, 0.5), false);
    if (water) {
      const first = -f.obj.position.z;
      assert.ok(f.obj.position.y < 0 && first > 0);
      afterImpact(f, 0.5);
      assert.ok(-f.obj.position.z - first < first * 0.25);
      assert.equal(f.anchor.y, 0);
    }
    assert.ok(afterImpact(f, 3));
  }
});
test("high-altitude kills always reach the surface before impact", () => {
  for (const player of [true, false]) {
    const f = wreck(12000),
      land = { height: () => 0, sea: true };
    let landed = false;
    for (let i = 0; i < 3000 && !landed; i++)
      landed = descend(f, 1 / 90, land, player);
    assert.ok(landed);
    assert.equal(f.obj.position.y, 2);
    assert.ok(f.time > 10.5);
  }
});
test("direct impact replays the approach and ends at the actual contact point", () => {
  const track = approachRecorder(),
    obj = new Group();
  for (let i = 0; i <= 60; i++)
    track.record(new Vector3(i, 64 - i, 0), obj.quaternion, i / 30, true);
  assert.ok(track.play(obj, 0.3));
  assert.ok(obj.position.y > 4 && obj.position.y < 34);
  assert.equal(track.play(obj, 2), false);
  assert.deepEqual(obj.position.toArray(), [60, 4, 0]);
});
