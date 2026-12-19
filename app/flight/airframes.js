import { Group, MathUtils } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import frames from "./airframes.json" with { type: "json" };
import { aircraft as fallback, missileModel, V } from "./models.js";

const loader = new GLTFLoader(),
  cache = new Map(),
  pending = new Map();
export function assetURL(name, source = false) {
  return new URL(
    "aircraft/" +
      (source ? "source/" : "") +
      frames[name].file +
      (source ? ".blend" : ".glb"),
    document.baseURI,
  ).href;
}
function fetchModel(name) {
  if (!pending.has(name)) {
    const request = loader
      .loadAsync(assetURL(name))
      .then(({ scene }) => {
        cache.set(name, scene);
        if (cache.size > 10) cache.delete(cache.keys().next().value);
        return scene;
      })
      .finally(() => pending.delete(name));
    pending.set(name, request);
  }
  return pending.get(name);
}
export function instantiate(name, scene) {
  const meta = frames[name],
    root = scene.clone(true),
    rotors = [],
    wings = [],
    hotRings = [];
  // Each instance can be released independently by combat and hangar scenes.
  root.traverse((o) => {
    if (o.isMesh) {
      o.geometry = o.geometry.clone();
      o.material = o.material.clone();
      if (o.material.name === "Finish.8a462b") {
        o.material.emissive.setHex(0xff530d);
        o.material.emissiveIntensity = 0;
        hotRings.push(o.material);
      }
    }
    if (/^Rotor_\d+$/.test(o.name)) rotors.push(o);
    if (/^Sweep_[RL]$/.test(o.name)) wings.push(o);
  });
  const order = [0, 2, 4, 6, 1, 3, 5, 7];
  const stores = meta.mounts.map(([x, y, z]) => {
    const m = missileModel(),
      parent = wings.find((w) => w.position.x * x > 0) ?? root;
    parent.add(m);
    m.position.set(x, y, z).sub(parent.position);
    return m;
  });
  root.userData = {
    engines: meta.engines.map((a) => V(...a)),
    load: (n) =>
      stores.forEach((m, i) => {
        m.visible = order[i] < n;
      }),
    hardpoint: (n) => {
      const m = stores[order.indexOf(n - 1)];
      if (!m) return V(n % 2 ? 0.9 : -0.9, -0.7, 0);
      const p = m.position.clone();
      return m.parent === root
        ? p
        : p.applyQuaternion(m.parent.quaternion).add(m.parent.position);
    },
    animate: (t, v) => {
      for (const m of hotRings)
        m.emissiveIntensity =
          MathUtils.smoothstep(v, 90, 480) * (1.3 + 0.08 * Math.sin(t * 37));
      rotors.forEach((o, i) => {
        o.rotation.z = t * 37 + i * 1.5;
      });
      wings.forEach((o) => {
        o.rotation.y =
          -Math.sign(o.position.x) * MathUtils.clamp((v - 170) / 500, 0, 0.65);
      });
      if (wings.length)
        for (const m of stores) m.rotation.y = -m.parent.rotation.y;
    },
    blender: true,
  };
  root.userData.load(4);
  return root;
}
export function aircraft(name, release) {
  if (cache.has(name)) return instantiate(name, cache.get(name));
  const g = new Group();
  let current = fallback(name),
    count = 4;
  g.add(current);
  g.userData.load = (n) => {
    count = n;
    current.userData.load(n);
  };
  g.userData.animate = (...args) => current.userData.animate(...args);
  g.userData.hardpoint = (n) => current.userData.hardpoint(n);
  fetchModel(name)
    .then((scene) => {
      if (g.userData.retired) return;
      const next = instantiate(name, scene);
      next.userData.load(count);
      g.remove(current);
      release(current);
      g.add(next);
      current = next;
      g.userData.blender = true;
    })
    .catch((e) => console.warn(name, e));
  return g;
}
export function parkedAircraft(name, refresh) {
  if (cache.has(name)) return instantiate(name, cache.get(name));
  fetchModel(name)
    .then(refresh)
    .catch((e) => console.warn(name, e));
  return fallback(name);
}
