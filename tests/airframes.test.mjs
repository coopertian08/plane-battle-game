import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Vector3 } from "three";
import { fleet } from "../app/flight/models.js";
import { instantiate } from "../app/flight/airframes.js";
import frames from "../app/flight/airframes.json" with { type: "json" };
for (const [name, [length, span, , , , motors, , layout]] of Object.entries(
  fleet,
)) {
  test(name, async () => {
    const { file, mounts } = frames[name];
    const source = await readFile("public/aircraft/source/" + file + ".blend");
    assert.ok(source.length > 10000);
    const bytes = await readFile("public/aircraft/" + file + ".glb");
    const { scene } = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      "",
    );
    const size = new Box3().setFromObject(scene).getSize(new Vector3());
    assert.ok(
      Math.abs(size.x / span - 1) < 0.08 &&
        Math.abs(size.z / length - 1) < 0.12 &&
        size.y > 1 &&
        size.y < length,
      JSON.stringify(size),
    );
    const model = instantiate(name, scene);
    model.userData.animate(1, 420);
    if (layout.includes("prop")) {
      assert.equal(model.userData.engines.length, motors);
      model.userData.engines.forEach((p, i) => {
        const rotor = model.getObjectByName("Rotor_" + i);
        assert.ok(rotor.rotation.z);
        assert.ok(
          Math.hypot(p.x - rotor.position.x, p.y - rotor.position.y) < 0.001,
        );
      });
    }
    if (layout.includes("swing"))
      assert.ok(model.getObjectByName("Sweep_R").rotation.y < 0);
    for (let n = mounts.length; n > 0; n--) {
      model.userData.load(n);
      assert.ok(Math.abs(model.userData.hardpoint(n).x) > 0);
    }
  });
}
