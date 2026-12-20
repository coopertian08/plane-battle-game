import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Box3, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { aircraft, fleet, missileModel } from "../app/flight/models.js";
import { world, maps, combatRadius } from "../app/flight/world.js";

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

import {
  finish,
  gates,
  inventory,
  loadProgress,
  missions,
  hangars,
} from "../app/flight/campaign.js";

test("campaign clears grant blueprint eligibility without unlocking aircraft", () => {
  let p = loadProgress(null);
  assert.deepEqual(
    inventory(0, p)
      .filter((x) => x.open)
      .map((x) => x.name),
    ["歼-8", "F-16", "MiG-29"],
  );
  assert.deepEqual(finish(p, 0, 1, 100), p);
  assert.deepEqual(finish(p, 0, 0, 0), p);
  assert.deepEqual(finish(p, 2, 0, 100), p);
  assert.deepEqual(finish(p, 1, 0, 100), p);
  assert.equal(missions(0).length, 27);
  assert.deepEqual(gates, [0, 5, 10, 10]);
  for (const [i, mission] of missions(0).entries()) {
    assert.equal(
      inventory(0, p).find((x) => x.name === mission.reward).open,
      false,
    );
    p = loadProgress(JSON.stringify(finish(p, 0, i, mission.goal)));
    assert.equal(p[0], i + 1);
    assert.deepEqual(finish(p, 0, i, mission.goal), p);
    assert.equal(inventory(0, p).filter((x) => x.open).length, 3);
    assert.equal(
      inventory(1, p).find((x) => x.name === mission.reward).open,
      false,
    );
  }
  p = finish(p, 1, 0, 42);
  assert.equal(finish(p, 1, 0, 2)[1], 42);
  for (const mode of [2, 3]) {
    for (const [i, mission] of missions(mode).entries())
      p = finish(p, mode, i, mission.goal);
    assert.equal(inventory(mode, p).filter((x) => x.open).length, 1);
  }
  assert.deepEqual(p, [27, 42, 6, 6]);
  assert.deepEqual(
    new Set(hangars.flat().filter(Boolean)),
    new Set(Object.keys(fleet)),
  );
  assert.deepEqual(loadProgress("invalid"), [0, 0, 0, 0]);
});
test("missiles detach and reload in successive waves", () => {
  const plane = aircraft("歼-8");
  for (const count of [8, 7, 6, 5, 4, 3, 2, 1, 0, 2, 4]) {
    plane.userData.load(count);
    assert.equal(
      plane.children.filter((x) => x.isGroup && x.visible).length,
      count,
    );
  }
});

test("external stores launch from independent positions and have a finned body", () => {
  const jet = aircraft("F-16");
  const mounts = Array.from({ length: 8 }, (_, i) =>
    jet.userData.hardpoint(i + 1),
  );
  assert.equal(new Set(mounts.map((v) => v.x)).size, 8);
  assert.ok(mounts.every((v, i) => v.y < 0 && v.x * mounts[i ^ 1].x < 0));
  const m = new Box3().setFromObject(missileModel());
  assert.ok(m.max.z - m.min.z > 3);
  assert.ok(m.max.x - m.min.x > 0.45);
});

test("each vintage engine shares its axis with a propeller and has a continuous shaft", () => {
  for (const [name, meta] of Object.entries(fleet)) {
    if (!meta[7].includes("prop")) continue;
    const g = aircraft(name);
    const rotors = g.children.filter((m) => m.isGroup);
    assert.equal(rotors.length, meta[5], name);
    for (const [i, axis] of g.userData.engines.entries()) {
      const hub = rotors[i].position;
      assert.equal(axis.x, hub.x, name);
      assert.equal(axis.y, hub.y, name);
      assert.ok(axis.z > hub.z && axis.z - hub.z < 0.6, name);
    }
  }
});

test("expanded mountain sectors use the visible terrain for collision at high altitude and the map edges", () => {
  const scene = new Scene();
  const land = world(scene, 1, true);
  const camera = new PerspectiveCamera(65, 1, 0.06, 48000);
  camera.position.y = 14000;
  land.update(camera);
  assert.ok(camera.far > camera.position.y);
  assert.equal(combatRadius, 36000);
  const terrain = scene.children.find(
    (o) => o.geometry?.parameters?.width === 96000,
  );
  assert.ok(terrain);
  const down = new Vector3(0, -1, 0);
  for (const [x, z] of [
    [3050, 4711],
    [-7601, 9469],
    [26850, -29384],
    [-35981, 35630],
  ]) {
    const [hit] = new Raycaster(new Vector3(x, 14000, z), down).intersectObject(
      terrain,
    );
    assert.ok(hit);
    assert.ok(Math.abs(land.height(x, z) - hit.point.y) < 0.001);
  }
});
