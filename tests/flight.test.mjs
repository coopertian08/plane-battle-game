import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Box3 } from "three";
import { aircraft, fleet } from "../app/flight/models.js";
import { world, maps } from "../app/flight/world.js";

test("all aircraft have finite geometry, a full wingspan and upright tails", () => {
  assert.equal(Object.keys(fleet).length, 40);
  for (const [name, [length, span]] of Object.entries(fleet)) {
    const plane = aircraft(name);
    const bounds = new Box3().setFromObject(plane);
    assert.ok(
      bounds.min.x <= -span * 0.49 && bounds.max.x >= span * 0.49,
      name,
    );
    assert.ok(
      bounds.max.y > length * 0.12 && bounds.min.y > -length * 0.19,
      name,
    );
    plane.userData.animate(5, 480);
    plane.traverse((m) => {
      if (!m.isMesh) return;
      assert.ok(
        m.geometry.attributes.position.array.every(Number.isFinite),
        name,
      );
    });
  }
});
test("distinct terrain, usable runway and safe spawn in every sector", () => {
  const profiles = new Set();
  for (const k of maps.keys()) {
    const scene = new Scene();
    const { height } = world(scene, k, true);
    assert.ok(Number.isFinite(height(0, 3100)));
    assert.equal(height(-1180, 0), 24);
    profiles.add(
      Array.from({ length: 50 }, (_, i) =>
        height(-8000 + i * 314, i * 153),
      ).join(","),
    );
    scene.clear();
  }
  assert.equal(profiles.size, maps.length);
});
