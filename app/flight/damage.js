import { Vector3, Quaternion, Raycaster, Line3, MathUtils } from "three";
import zones from "./zones.json" with { type: "json" };
import { fleet } from "./models.js";

export function damageState(name) {
  return {
    name,
    sites: new Map(),
    previous: new Vector3(),
    engines: zones[name].engines.map(() => 0),
    wings: [0, 0],
  };
}

// In model coordinates the nose points along -Z. Use the relative path
// so that fast rounds cannot skip through a moving plane between ticks.
export function impact(obj, damage, start, end, blastRadius = 0) {
  const from = start.clone().sub(damage.previous).add(obj.position);
  const nearest = new Line3(from, end).closestPointToPoint(
    obj.position,
    true,
    new Vector3(),
  );
  const distance = nearest.distanceTo(obj.position);
  const [length, span] = fleet[damage.name];
  if (distance > Math.max(blastRadius, length, span)) return null;
  obj.updateMatrixWorld(true);
  const delta = end.clone().sub(from);
  const ray = new Raycaster(from, delta.clone().normalize(), 0, delta.length());
  const visibleHit = (h) => {
    for (let node = h.object; node !== obj; node = node.parent)
      if (!node.visible) return false;
    return true;
  };
  const hit = ray.intersectObject(obj, true).find(visibleHit);
  if (!hit && (!blastRadius || distance > blastRadius)) return null;
  // For an airburst use the skin facing the detonation, never open air.
  let point = hit?.point;
  if (!hit && distance > 0) {
    ray.set(nearest, obj.position.clone().sub(nearest).normalize());
    ray.far = distance;
    point = ray.intersectObject(obj, true).find(visibleHit)?.point;
  }
  const local = obj.worldToLocal((point ?? obj.position).clone());
  return { local, direct: !!hit };
}

export function damagePart(state, { local, direct }, heavy) {
  const { x, y, z } = local,
    zone = zones[state.name];
  const power = heavy ? 1 : 0.55;
  let label = "机身",
    fatal = false;
  const index = zone.engines.findIndex(
    ([cx, cy, cz, r, d]) =>
      Math.abs(z - cz) <= d && Math.hypot(x - cx, y - cy) <= r,
  );
  if (direct && z < zone.nose && Math.abs(x) < zone.body) {
    label = "机头";
    fatal = true;
  } else if (index >= 0) {
    state.engines[index] = Math.min(1, state.engines[index] + power);
    const side = zone.engines[index][0];
    label =
      (side < 0 ? "左" : side > 0 ? "右" : "") +
      "发动机" +
      (state.engines.length > 2 ? index + 1 : "");
  } else if (Math.abs(x) > zone.body && z < fleet[state.name][0] * 0.37) {
    const side = x < 0 ? 0 : 1;
    state.wings[side] = Math.min(1, state.wings[side] + power);
    label = side ? "右翼" : "左翼";
  } else if (z > fleet[state.name][0] * 0.31) label = "尾段";
  const severity = Math.min(1, (state.sites.get(label)?.severity || 0) + power);
  state.sites.set(label, { local: local.clone(), severity, next: 0 });
  state.last = label;
  return fatal;
}

export function impairment(state, t) {
  const [left, right] = state.wings;
  let loss = 0,
    asymmetry = 0;
  state.engines.forEach((d, i) => {
    loss += d / state.engines.length;
    asymmetry -= Math.sign(zones[state.name].engines[i][0]) * d;
  });
  const wing = left + right;
  const flutter = Math.sin(t * 5.7) * 0.65 + Math.sin(t * 9.1) * 0.35;
  return {
    thrust: 1 - loss,
    drag:
      loss * 1.45 +
      wing * 0.34 +
      (state.sites.get("机身")?.severity || 0) * 0.26,
    lift: 1 - 0.26 * wing,
    control: 1 - wing * 0.24 - (state.sites.get("尾段")?.severity || 0) * 0.4,
    yaw: asymmetry * (0.27 + 0.085 * flutter) + (left - right) * 0.09,
    bank:
      (left - right) * 0.95 +
      asymmetry * 0.36 +
      flutter * (wing * 0.11 + loss * 0.33),
    pitch: loss * 0.13 * flutter - wing * 0.08,
  };
}

export function startFall(obj, damage, velocity) {
  const dir = velocity.clone();
  dir.y = 0;
  if (dir.lengthSq() < 1) dir.set(0, 0, -1);
  const offset = damage.sites.get(damage.last)?.local.x || 0;
  return {
    obj,
    damage,
    velocity,
    dir: dir.normalize(),
    sign: offset > 0 ? -1 : 1,
    time: 0,
  };
}
const vertical = new Vector3(0, 1, 0),
  forward = new Vector3(0, 0, -1);
export function fallStep(f, dt, ground) {
  f.time += dt;
  const { velocity: v, obj, sign, time } = f;
  const spin = sign * Math.min(1, time * 0.7);
  f.dir.applyAxisAngle(vertical, spin * dt * 1.45);
  const speed = Math.hypot(v.x, v.z);
  const horizontal = MathUtils.damp(speed, 24, 0.85, dt);
  v.set(
    f.dir.x * horizontal,
    MathUtils.damp(v.y, -165, 0.78, dt),
    f.dir.z * horizontal,
  );
  obj.position.addScaledVector(v, dt);
  const attitude = new Quaternion().setFromUnitVectors(
    forward,
    v.clone().normalize(),
  );
  attitude.multiply(
    new Quaternion().setFromAxisAngle(
      forward,
      -sign * (time < 1.5 ? time * time * 1.16 : 3.48 * (time - 0.75)),
    ),
  );
  obj.quaternion.slerp(attitude, 1 - Math.exp(-dt * 7));
  const floor = ground(obj.position.x, obj.position.z) + 2;
  if (obj.position.y <= floor) {
    obj.position.y = floor;
    return true;
  }
  return false;
}
