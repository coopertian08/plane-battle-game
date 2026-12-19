import { parkedAircraft } from "./airframes.js";
import * as T from "three";
import { fleet, part, V, box, tube, batch } from "./models.js";

function room(scene) {
  const g = new T.Group(),
    steel = 0x394956,
    trim = 0x647785,
    stripe = 0xf0aa36;
  const light = new T.MeshBasicMaterial({ color: 0xe7fcff });
  scene.background = new T.Color(0x344451);
  scene.add(new T.HemisphereLight(0xf6fcff, 0x8d979f, 1.9));
  for (const [x, y, z, c, v] of [
    [8, 15, -5, 0xfff1dd, 2.1],
    [-8, 9, 9, 0xa2d9ff, 2.4],
    [-12, 6, -15, 0xbad9ff, 1.1],
  ]) {
    const lamp = new T.DirectionalLight(c, v);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  box(g, 0x66727c, 0, -0.22, 0, 99, 0.42, 99);
  for (let i = -11; i <= 11; i++) {
    box(g, steel, i * 4, 0, 0, 0.026, 0.012, 90);
    box(g, steel, 0, 0, i * 4, 90, 0.012, 0.026);
  }
  for (const s of [-1, 1]) {
    box(g, stripe, 10 * s, 0.02, 0, 0.105, 0.014, 31);
    box(g, 0xdadcd7, 0, 0.014, s * 10, 20, 0.016, 0.076);
    for (let j = -6; j <= 6; j++)
      box(g, stripe, 0, 0.013, j * 2.65, 0.13, 0.015, 1.25);
    for (let j = -12; j <= 12; j++)
      box(g, stripe, s * 10.5, 0.02, j * 0.7, 0.81, 0.015, 0.255).rotation.y =
        0.63;
    for (const angle of [0, Math.PI / 2]) {
      const wall = new T.Group();
      g.add(wall);
      wall.rotation.y = angle;
      box(wall, steel, 0, 8, s * 32, 65, 19, 0.3);
      for (let i = -8; i <= 8; i++) {
        const x = i * 4;
        box(wall, trim, x, 8, s * 31.6, 0.31, 18, 0.5);
        box(wall, 0x546671, x, 3.2, s * 31.55, 3.72, 6.4, 0.22);
        for (let r = 0; r < 3; r++)
          box(wall, light, x, 8 + r * 1.17, s * 31.56, 3.35, 1, 0.1);
        for (let j = 0; j < 4; j++)
          box(wall, steel, x - 1.5 + j * 0.95, 9, s * 31.32, 0.052, 4, 0.1);
        box(wall, stripe, x, 1.04, s * 31.32, 3.95, 0.16, 0.1);
        if (i % 2 === 0)
          box(wall, steel, x, 12, s * 29, 0.25, 0.3, 8).rotation.x = -s * 0.65;
      }
      for (const m of [...wall.children]) g.attach(m);
      g.remove(wall);
    }
    for (let j = -2; j <= 2; j++) {
      const x = j * 7,
        z = s * 17;
      box(g, 0x45535d, x, 0.7, z, 3, 1.4, 1.7);
      box(g, 0xb47528, x, 1.55, z, 3.05, 0.24, 1.75);
      for (let i = -2; i <= 2; i++)
        box(g, 0x23323e, x + i * 0.48, 1.01, z - s * 0.87, 0.4, 0.33, 0.06);
    }
  }
  box(g, steel, 0, 17, 0, 68, 0.35, 68);
  for (let j = -4; j <= 4; j++) {
    box(g, trim, 0, 15, j * 7, 64, 0.41, 0.37);
    for (let i = -3; i <= 3; i++)
      box(g, light, i * 8, 14.64, j * 7, 5, 0.09, 0.76);
  }
  batch(g);
  // Basic materials stay luminous after geometry batching.
  for (const m of g.children)
    if (m.material.color.getHex() === 0xe7fcff) m.material = light;
  scene.add(g);
  const shade = document.createElement("canvas");
  shade.width = shade.height = 256;
  const c = shade.getContext("2d"),
    grad = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "#000e");
  grad.addColorStop(0.45, "#0008");
  grad.addColorStop(1, "#0000");
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(shade);
  const shadow = part(
    scene,
    new T.PlaneGeometry(19, 18),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    0,
    0.045,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
}
function gear(g, l, b, height, prop) {
  const frame = new T.Group();
  for (const [x, z] of [
    [0, (prop ? 0.39 : -0.3) * l],
    [-b * 0.155, (prop ? -0.14 : 0.09) * l],
    [b * 0.155, (prop ? -0.14 : 0.09) * l],
  ]) {
    const r = Math.min(0.54, l * (x ? 0.032 : 0.024)),
      y = -height + r;
    const top = V(x * 0.6, prop && x ? -0.036 * l : 0, z),
      foot = V(x, y, z);
    tube(frame, 0x909fa5, [top, foot], 0.069);
    tube(
      frame,
      0x4d565b,
      [top.clone().add(V(0, 0, prop ? 0.26 : 0.76)), foot],
      0.041,
    );
    part(
      frame,
      new T.TorusGeometry(r * 0.72, r * 0.28, 14, 32),
      0x171d21,
      x,
      y,
      z,
    ).rotation.y = Math.PI / 2;
    part(
      frame,
      new T.CylinderGeometry(r * 0.52, r * 0.52, r * 0.58, 24),
      0x88949a,
      x,
      y,
      z,
    ).rotation.z = Math.PI / 2;
  }
  batch(frame);
  g.add(frame);
}
export function createBay(release) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.1, 140);
  room(scene);
  let plane,
    jet,
    key,
    focus = V(),
    angle = 0.86,
    tilt = 0.46,
    radius = 29,
    scale,
    floor,
    level;
  const uniforms = {
    center: { value: V() },
    reach: { value: V(1, 1, 1) },
    pulse: { value: 0 },
  };
  const lit = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    side: T.DoubleSide,
    vertexShader: `varying vec3 pt;void main(){pt=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
    fragmentShader: `varying vec3 pt;uniform vec3 center,reach;uniform float pulse;
 void main(){float r=length((pt-center)/reach);if(r>1.)discard;gl_FragColor=vec4(1.,.025,.012,pulse*(1.-smoothstep(.72,1.,r)));}`,
  });
  function park(name, n) {
    if (jet) {
      scene.remove(jet);
      release(jet);
    }
    key = undefined;
    plane = name;
    level = n;
    const [l, b, , , , , , layout] = fleet[name];
    scale = 16 / Math.max(l, b);
    jet = parkedAircraft(name, () => {
      if (plane === name && !jet.userData.retired) level = -1;
    });
    document.querySelector("#modelKind").textContent = jet.userData.blender
      ? "Blender 模型"
      : "轻量模型";
    jet.userData.load(n + 4);
    const bounds = new T.Box3().setFromObject(jet);
    floor = Math.max(-bounds.min.y + 0.16, l * 0.123);
    if (jet.userData.blender && ["D3A", "E13A"].includes(name))
      floor = -bounds.min.y;
    else gear(jet, l, b, floor, layout.includes("prop"));
    jet.scale.setScalar(scale);
    jet.position.y = floor * scale + 0.04;
    scene.add(jet);
    const meshes = [];
    jet.traverse((o) => {
      if (o.isMesh) {
        if (o.material.emissive?.getHex()) {
          o.material.emissive.setHex(0);
          o.material.color.setHex(0x1a2026);
        }
        meshes.push(o);
      }
    });
    for (const o of meshes) {
      const glow = new T.Mesh(o.geometry, lit);
      glow.renderOrder = 9;
      glow.userData.glow = true;
      o.add(glow);
    }
    focus.set(0, jet.position.y, 0);
  }
  function draw(
    renderer,
    w,
    h,
    name,
    upgrade,
    missileLevel,
    orbit,
    elev,
    zoom,
    dt,
    time,
  ) {
    if (name !== plane || level !== missileLevel) park(name, missileLevel);
    const [l, b, , , , , , layout] = fleet[name],
      prop = layout.includes("prop");
    const motor =
      jet.userData.engines?.find((v) => v.x >= 0) ||
      V(0, -l * 0.014, l * 0.432);
    const positions = {
      engine: [motor, prop ? 0.81 : 2.63, prop ? 0.17 : 0.24, 0.16],
      speed: [motor, prop ? 1.2 : 2.37, 0.16, 0.23],
      armor: [V(0, l * 0.04, -l * 0.19), 1.06, 0.48, 0.17],
      missiles: [V(b * 0.32, -0.46, 0), 1.87, 0.15, 0.22],
      firepower: [V(l * 0.04, 0, -l * 0.32), 0.91, 0.23, 0.15],
      ammo: [V(0, 0, -l * 0.14), 1.42, 0.34, 0.16],
      fuelTank: [V(b * 0.13, 0, l * 0.055), 1.52, 0.71, 0.21],
      tanker: [V(0, l * 0.046, 0), 2, 0.82, 0.15],
      radar: [V(0, 0, -l * 0.43), 0.47, 0.27, 0.14],
      countermeasures: [V(0, 0, l * 0.32), 2.5, 0.48, 0.14],
    };
    const target = positions[upgrade];
    if (key !== upgrade) {
      key = upgrade;
      jet.traverse((m) => {
        if (m.userData.glow) m.visible = !!target;
      });
    }
    const anchor = (target ? target[0].clone() : V())
      .multiplyScalar(scale)
      .add(jet.position);
    uniforms.center.value.copy(anchor);
    uniforms.reach.value.setScalar((target?.[3] || 0.16) * l * scale);
    if (!prop && upgrade === "engine")
      uniforms.reach.value.set(0.135, 0.051, 0.135).multiplyScalar(l * scale);
    if (prop && upgrade === "engine")
      uniforms.reach.value.setScalar(1.43 * scale);
    uniforms.pulse.value = target ? 0.32 + 0.24 * Math.sin(time * 5) : 0;
    const k = 1 - Math.exp(-dt * 5),
      portrait = w / h < 0.85;
    focus.lerp(anchor, k);
    angle += ((target?.[1] ?? 0.86) + orbit - angle) * k;
    tilt +=
      (Math.max(0.06, Math.min(1.4, (target?.[2] ?? 0.46) + elev - 0.45)) -
        tilt) *
      k;
    const distance = Math.min(29, (target ? 15 : 36) / zoom);
    camera.fov =
      (2 *
        Math.atan(
          (Math.tan((31 * Math.PI) / 360) *
            Math.max(1, (1.62 * h) / w) *
            (target ? 15 : 36)) /
            zoom /
            distance,
        ) *
        180) /
      Math.PI;
    radius += (distance - radius) * k;
    camera.setViewOffset(
      w,
      h,
      portrait ? 0 : -0.19 * w,
      portrait ? 0.267 * h : 0,
      w,
      h,
    );
    camera.position
      .copy(focus)
      .addScaledVector(
        V(
          Math.sin(angle) * Math.cos(tilt),
          Math.sin(tilt),
          -Math.cos(angle) * Math.cos(tilt),
        ),
        radius,
      );
    camera.lookAt(focus);
    renderer.render(scene, camera);
  }
  return { draw, dispose: () => release(scene) };
}
