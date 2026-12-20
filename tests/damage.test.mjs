import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3, Group } from "three";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  damageState,
  damagePart,
  impairment,
  impact,
  startFall,
  fallStep,
} from "../app/flight/damage.js";
import zones from "../app/flight/zones.json" with { type: "json" };
import { fleet } from "../app/flight/models.js";
const V = (...args) => new Vector3(...args);
test("damage zones match each aircraft and individual engines", () => {
  for (const [name, spec] of Object.entries(fleet)) {
    const state = damageState(name);
    assert.equal(state.engines.length, spec[5], name);
    for (const [i, [x, y, z]] of zones[name].engines.entries()) {
      const d = damageState(name);
      damagePart(d, { local: V(x, y, z), direct: false }, true);
      assert.equal(d.engines[i], 1, name);
      assert.ok(impairment(d, 0).thrust < 1);
    }
  }
});
test("moving, rolled J-8: nose is lethal, empty space misses, wing smoke stays local", async () => {
  const data = await readFile("public/aircraft/J-8.glb");
  const { scene } = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    "",
  );
  const d = damageState("歼-8");
  scene.position.set(93, 201, 771);
  scene.rotation.set(0.45, 0.87, 1.21);
  scene.visible = false;
  d.previous.copy(scene.position).add(V(2, 0, 3));
  const trace = (a, b) =>
    impact(
      scene,
      d,
      scene.localToWorld(a).add(V(2, 0, 3)),
      scene.localToWorld(b),
    );
  const nose = trace(V(0, 0, -17), V(0, 0, 0));
  assert.ok(nose && damagePart(d, nose, false));
  assert.equal(trace(V(4, 2, -6), V(4, -2, -6)), null);
  const wing = trace(V(-3, 3, 4), V(-3, -3, 4));
  assert.ok(wing && !damagePart(d, wing, false));
  assert.ok(impairment(d, 0).bank > 0);
  assert.ok(Math.abs(d.sites.get("左翼").local.x + 3) < 0.001);
  damagePart(d, wing, false);
  assert.equal(d.sites.get("左翼").severity, 1);
  assert.ok(impairment(d, 0).lift < 1);
});
test("asymmetric thrust, repeated hits and spin to impact", () => {
  const d = damageState("歼-8");
  assert.equal(
    damagePart(d, { direct: false, local: V(0, 0, -9) }, true),
    false,
  );
  damagePart(d, { direct: true, local: V(0.74, 0, 7) }, true);
  const faults = impairment(d, 0.5);
  assert.equal(faults.thrust, 0.5);
  assert.ok(faults.yaw < 0 && faults.drag > 0);
  const obj = new Group();
  obj.position.y = 900;
  const f = startFall(obj, d, V(0, 0, -300));
  for (let i = 0; i < 900; i++) if (fallStep(f, 1 / 90, () => 0)) break;
  assert.equal(obj.position.y, 2);
  assert.ok(f.time > 3 && Math.abs(obj.position.x) > 1);
});
