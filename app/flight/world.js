import * as T from "three";
import { part, box, batch, loft } from "./models.js";
const { sin, cos, abs, exp, max, floor } = Math;
function hash(x, z) {
  const n = sin(x * 132.7 + z * 317.3) * 43157;
  return n - floor(n);
}
function noise(x, z) {
  const a = floor(x),
    b = floor(z),
    u = x - a,
    v = z - b;
  return T.MathUtils.lerp(
    T.MathUtils.lerp(hash(a, b), hash(a + 1, b), u),
    T.MathUtils.lerp(hash(a, b + 1), hash(a + 1, b + 1), u),
    v,
  );
}
export const combatRadius = 36000;
// Spend half the samples on the inner 14 km. Grow cell size gradually
// outside the mission area so the mountains reach well beyond the boundary.
function terrainAxis(segments) {
  const axis = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const t = (2 * i) / segments - 1;
    axis[i] = 14000 * t + Math.sign(t) * 136000 * max(0, abs(t) - 0.5) ** 2;
  }
  function coordinate(distance) {
    let lo = 0,
      hi = segments;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (axis[mid] <= distance) lo = mid;
      else hi = mid;
    }
    return (
      lo +
      T.MathUtils.clamp(
        (distance - axis[lo]) / (axis[hi] - axis[lo]),
        0,
        0.999999,
      )
    );
  }
  return { axis, coordinate };
}

export const maps = [
  "海峡防线",
  "雪岭峡谷",
  "赤沙高原",
  "珊瑚海域",
  "珍珠港湾",
  "中途岛礁",
  "瓜岛雨林",
  "菲律宾海",
  "印度洋",
  "莱特湾",
];
export function world(scene, k, low) {
  const snow = k === 1,
    desert = k === 2,
    sea = k !== 1 && k !== 2,
    evening = k === 2 || k === 4 || k === 9;
  const haze = evening ? 0xf8ce9f : 0xc4dfeb;
  scene.fog = new T.FogExp2(haze, 0.000083);
  scene.background = new T.Color(haze);
  scene.add(new T.HemisphereLight(0xe8f5ff, 0xb0a394, 1.63));
  const sun = new T.DirectionalLight(evening ? 0xffd298 : 0xfff1d9, 2.55);
  sun.position.set(-0.62, evening ? 0.28 : 0.68, -0.86);
  scene.add(sun);
  const sky = part(
    scene,
    new T.SphereGeometry(150000, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        sun: { value: sun.position.clone().normalize() },
        haze: { value: new T.Color(haze) },
        zenith: { value: new T.Color(evening ? 0x395679 : 0x155791) },
      },
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;uniform vec3 sun,haze,zenith;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);}
void main(){vec3 d=normalize(dir);float h=max(0.,d.y),s=max(dot(d,sun),0.);
vec3 c=mix(haze,zenith,1.-exp(-h*4.1));
vec2 p=d.xz/max(h,.01)*vec2(2.4,3.8);float a=.5,f=0.;
for(int i=0;i<6;i++){f+=n(p)*a;p=mat2(1.7,1.1,-1.1,1.7)*p+1.2;a*=.51;}
c=mix(c,mix(haze*.72,vec3(1.12),smoothstep(.48,.74,f)),smoothstep(.43,.69,f)*smoothstep(.015,.24,h));
c+=vec3(1.,.83,.54)*(.27*pow(s,12.)+.65*pow(s,260.)+2.*pow(s,9200.));
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    }),
  );
  const baseX = -1180;
  function height(x, z) {
    const u = x + 13721 * k,
      v = z - 4322 * k;
    let a = 0;
    for (let i = 0, s = 2800; i < 7; i++, s *= 0.485)
      a += (1 - abs(noise(u / s, v / s) * 2 - 1)) * s * 0.29;
    const channel = x - 1100 * sin(z * 0.00045 + k);
    let y = sea
      ? a * (k === 5 ? 0.18 : 0.84) -
        730 * (k === 5 ? 0.18 : 1) +
        270 * sin(u * 0.00083) * cos(v * 0.00054) -
        350 * exp((-channel * channel) / 1500000)
      : a * (snow ? 1.65 : 0.71) * Math.min(1, abs(channel) / 3400) + 40;
    if (sea && k !== 0) y -= (k % 3) * 90;
    const detail =
      noise(u / 162, v / 162) * 0.68 + noise(u / 72, v / 72) * 0.32;
    if (y > 20) y += (detail - 0.5) * Math.min(120, y * 0.29);
    const flat = T.MathUtils.smoothstep(
      max(abs(x - baseX) - 420, abs(z) - 1690),
      0,
      860,
    );
    return 24 + (y - 24) * flat;
  }
  const segments = low ? 288 : 576;
  const { axis, coordinate } = terrainAxis(segments);
  const grid = new T.PlaneGeometry(96000, 96000, segments, segments);
  grid.rotateX(-Math.PI / 2);
  const pos = grid.attributes.position,
    colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = axis[i % (segments + 1)],
      z = axis[floor(i / (segments + 1))],
      y = height(x, z);
    pos.setXYZ(i, x, y, z);
    grid.attributes.uv.setXY(i, x / 96000 + 0.5, z / 96000 + 0.5);
    const grass = desert ? 0xb37c4f : snow ? 0x475743 : 0x446244;
    const c = new T.Color(grass).lerp(
      new T.Color(desert ? 0xe6bd89 : 0x98a15e),
      noise(x / 550, z / 550) * 0.7,
    );
    if (sea && y < 40)
      c.lerp(new T.Color(0xefdaac), 1 - T.MathUtils.smoothstep(y, 5, 40));
    if (y > (snow ? 740 : 540) + noise(x / 230, z / 230) * 210)
      c.set(snow ? 0xe4eef3 : desert ? 0x845139 : 0x797969);
    c.multiplyScalar(0.7 + hash(x, z) * 0.38);
    c.toArray(colors, i * 3);
  }
  grid.setAttribute("color", new T.BufferAttribute(colors, 3));
  grid.computeVertexNormals();
  const cliff = new T.Color(desert ? 0x955334 : snow ? 0x676669 : 0x797267);
  const tinted = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const slope = 1 - grid.attributes.normal.getY(i);
    tinted
      .fromArray(colors, i * 3)
      .lerp(cliff, T.MathUtils.smoothstep(slope, 0.066, 0.34) * 0.86)
      .toArray(colors, i * 3);
  }
  const pixels = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < 512 * 512; i++) {
    const x = i % 512,
      z = floor(i / 512),
      v =
        105 +
        noise(x / 47, z / 47) * 55 +
        noise(x / 9, z / 9) * 52 +
        hash(x, z) * 42;
    pixels.set([v, v, v, 255], i * 4);
  }
  const map = new T.DataTexture(pixels, 512, 512);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(172, 172);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  part(scene, grid, new T.MeshLambertMaterial({ vertexColors: true, map }));
  if (sea) {
    // Interpolate seabed depth on the same grid for sandbanks and shallow reefs.
    const water = new T.PlaneGeometry(96000, 96000, segments, segments);
    const depths = new Float32Array(pos.count * 3);
    const deep = new T.Color(k === 5 || k === 3 ? 0x10537a : 0x123e61);
    const shallow = new T.Color(0x40b5ab),
      surf = new T.Color(0xbbe7d9);
    water.rotateX(-Math.PI / 2);
    for (let i = 0; i < pos.count; i++) {
      water.attributes.position.setXYZ(i, pos.getX(i), 0, pos.getZ(i));
      const depth = -pos.getY(i);
      tinted
        .copy(surf)
        .lerp(shallow, T.MathUtils.smoothstep(depth, 0, 32))
        .lerp(deep, T.MathUtils.smoothstep(depth, 25, 210))
        .toArray(depths, i * 3);
    }
    water.setAttribute("color", new T.BufferAttribute(depths, 3));
    water.attributes.uv.copy(grid.attributes.uv);
    const waves = map.clone();
    waves.repeat.set(267, 1350);
    waves.needsUpdate = true;
    part(
      scene,
      water,
      new T.MeshPhongMaterial({
        vertexColors: true,
        specular: 0x6b8594,
        shininess: 56,
        bumpMap: waves,
        bumpScale: 2,
        map: waves,
      }),
    );
  }
  const base = new T.Group(),
    dark = 0x40494b,
    white = 0xe9e7d6;
  box(base, dark, 0, 0, 0, 78, 1, 3200);
  box(base, 0x717571, 164, 0, 0, 225, 0.8, 2440);
  for (let j = -30; j <= 30; j++) box(base, white, 0, 0.6, j * 50, 2, 0.15, 24);
  for (const s of [-1, 1]) {
    box(base, white, s * 36, 0.6, 0, 1, 0.15, 3180);
    for (let j = 0; j < 8; j++)
      box(base, white, j * 8 - 28, 0.6, 1510 * s, 4, 0.15, 62);
  }
  for (let j = -5; j <= 5; j++) {
    box(base, 0x7e8889, 214, 12, j * 186, 94, 24, 118);
    box(base, dark, 166, 9, j * 186, 2, 18, 95);
    box(base, 0xe1b453, 109, 0.63, j * 186, 101, 0.12, 1.2);
    for (let n = -3; n <= 3; n++) {
      box(base, 0x9ca5a3, 164, 10, j * 186 + n * 14, 1, 20, 1);
      box(base, 0x394c55, 214, 28.7, j * 186 + n * 14, 64, 0.5, 4);
    }
    box(base, white, 214, 26, j * 186, 96, 5, 121);
  }
  box(base, white, -126, 29, 660, 20, 58, 20);
  box(base, 0x263543, -126, 61, 660, 34, 9, 34);
  box(base, white, -126, 67, 660, 36, 3, 36);
  box(base, dark, -126, 81, 660, 1, 28, 1);
  for (const side of [-1, 1]) {
    for (let i = -25; i <= 25; i++)
      box(base, 0xfee593, side * 43, 1, i * 61, 1.8, 2, 1.8);
    box(base, 0xdbc05a, 95 + side * 26, 0.67, 0, 1, 0.12, 2400);
  }
  // Dispersal bays and taxiway connectors.
  for (let i = -2; i <= 2; i++) {
    const z = i * 540;
    box(base, dark, 46, 0.02, z, 89, 1, 36);
    box(base, 0xdbc05a, 49, 0.65, z, 81, 0.12, 1.4);
    for (const side of [-1, 1])
      box(base, white, 55, 0.67, z + 15 * side, 49, 0.15, 0.72);
  }
  for (let i = 0; i < 6; i++) {
    const x = -220 - (i % 2) * 68,
      z = 480 - floor(i / 2) * 75;
    part(base, new T.CylinderGeometry(22, 22, 22, 20), white, x, 11, z);
    part(base, new T.CylinderGeometry(22.2, 22.2, 3, 20), 0xb25435, x, 16, z);
    part(base, new T.CylinderGeometry(5, 5, 1.8, 12), dark, x, 23, z);
    box(base, dark, x + 22, 11, z, 1, 22, 2.5);
  }
  // Approach lighting, control tower mullions and radar dome.
  for (let j = -2; j <= 2; j++) {
    for (const s of [-1, 1]) {
      box(base, white, -126 + 7.7 * j, 61, 660 + 17 * s, 1, 10, 1);
      box(base, white, -126 + 17 * s, 61, 660 + 7.7 * j, 1, 10, 1);
    }
  }
  for (let i = 0; i < 5; i++)
    box(base, i % 2 ? white : 0xcc4a30, -126, 72 + i * 5, 660, 2.2, 5, 2.2);
  box(base, dark, -178, 12, 821, 42, 24, 42);
  part(base, new T.IcosahedronGeometry(19, 2), white, -178, 36, 821);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      box(
        base,
        0xf8aa48,
        0,
        0.47,
        s * (1609 + i * 10),
        i === 5 ? 34 : 4,
        0.92,
        1.9,
      );
    }
    for (let i = 0; i < 6; i++)
      box(base, white, s * 16, 0.63, s * (1210 + i * 8), 7, 0.13, 3);
  }
  batch(base);
  base.position.set(baseX, 25, 0);
  scene.add(base);
  // Sample the same two triangles as PlaneGeometry, including the diagonal.
  const nseg = grid.parameters.widthSegments;
  function surface(x, z) {
    const u = coordinate(x);
    const v = coordinate(z);
    const i = floor(u),
      j = floor(v),
      a = u - i,
      b = v - j,
      k = j * (nseg + 1) + i;
    const tl = pos.getY(k),
      tr = pos.getY(k + 1),
      bl = pos.getY(k + nseg + 1),
      br = pos.getY(k + nseg + 2);
    return max(
      0,
      a + b <= 1
        ? tl * (1 - a - b) + tr * a + bl * b
        : br * (a + b - 1) + tr * (1 - b) + bl * (1 - a),
    );
  }
  const roofs = new Map(),
    ships = [];
  function obstacle(x, z) {
    let y = surface(x, z);
    const ix = Math.round(x / 68),
      iz = Math.round((z + 2500) / 74);
    if (abs(x - ix * 68) < 19 && abs(z + 2500 - iz * 74) < 24)
      y = max(y, roofs.get(ix * 1000 + iz) || 0);
    if (
      abs(x - baseX - 214) < 49 &&
      abs(z) < 995 &&
      abs(z - 186 * Math.round(z / 186)) < 62
    )
      y = max(y, 54);
    if (abs(x - baseX + 126) < 18 && abs(z - 660) < 18) y = max(y, 94);
    if (abs(x - baseX + 178) < 21 && abs(z - 821) < 21) y = max(y, 80);
    if (abs(x - baseX + 126) < 2 && abs(z - 660) < 2) y = max(y, 120);
    for (let i = 0; i < 6; i++) {
      if (
        (x - baseX + 220 + (i % 2) * 68) ** 2 +
          (z - 480 + floor(i / 2) * 75) ** 2 <
        23 ** 2
      )
        y = max(y, 49);
    }
    for (const ship of ships) {
      const dx = x - ship.position.x,
        dz = z - ship.position.z,
        a = ship.rotation.y;
      if (
        abs(dx * cos(a) - dz * sin(a)) < 28 &&
        abs(dx * sin(a) + dz * cos(a)) < 124
      )
        y = max(
          y,
          abs(dx * cos(a) - dz * sin(a) + 18) < 7 &&
            abs(dx * sin(a) + dz * cos(a) - 12) < 27
            ? 60
            : 17,
        );
    }
    return y;
  }
  // One mipmapped window atlas for the whole district.
  const facade = new Uint8Array(128 * 256 * 4);
  for (let row = 0; row < 256; row++)
    for (let col = 0; col < 128; col++) {
      const glass = col % 16 > 3 && row % 16 > 5;
      const shade = hash(col >> 4, row >> 4);
      const rgb = glass
        ? evening && shade > 0.7
          ? [255, 203, 117]
          : [68 + shade * 62, 105 + shade * 43, 145 + shade * 28]
        : [226, 228, 228];
      facade.set([...rgb, 255], (row * 128 + col) * 4);
    }
  const windows = new T.DataTexture(facade, 128, 256);
  windows.generateMipmaps = true;
  windows.minFilter = T.LinearMipmapLinearFilter;
  windows.needsUpdate = true;
  const dummy = new T.Object3D();
  const districts = [
    [0, -2500],
    [274 * 68, -2500 - 165 * 74],
    [-253 * 68, -2500 + 267 * 74],
    [349 * 68, -2500 + 243 * 74],
    [-332 * 68, -2500 - 288 * 74],
  ];
  const citySize = low ? 1100 : 3400;
  const roofCaps = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color: 0x818688 }),
    citySize,
  );
  const roofUnits = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color: 0xb7babe }),
    citySize,
  );
  let blocks = 0;
  for (const city of [true, false]) {
    const mesh = new T.InstancedMesh(
      city
        ? new T.BoxGeometry()
        : new T.LatheGeometry(
            [
              [0, -0.5],
              [0.078, -0.5],
              [0.078, -0.218],
              [0.46, -0.23],
              [0.2, 0.045],
              [0.34, 0.028],
              [0.108, 0.282],
              [0.214, 0.228],
              [0, 0.5],
            ].map(([x, y]) => new T.Vector2(x, y)),
            6,
          ),
      new T.MeshLambertMaterial(city ? { map: windows } : {}),
      city ? citySize : low ? 4100 : 16400,
    );
    let n = 0;
    for (let i = 0; i < mesh.instanceMatrix.count; i++) {
      const [cx, cz] = districts[i % 9 < 5 ? 0 : (i % 9) - 4];
      const x = city
          ? cx + (floor(hash(i, 1) * 90) - 45) * 68
          : cx + (hash(i, 2) - 0.5) * 15700,
        z = city
          ? cz + (floor(hash(i, 3) * 85) - 45) * 74
          : cz + (hash(i, 4) - 0.5) * 15700;
      const y = surface(x, z);
      if (
        y < 12 ||
        y > 650 ||
        (abs(x - baseX) < 395 && abs(z) < 1680) ||
        (desert && !city)
      )
        continue;
      const h = city ? 18 + hash(i, 5) ** 4 * 110 : 13 + hash(i, 6) * 24;
      if (city) {
        const id = Math.round(x / 68) * 1000 + Math.round((z + 2500) / 74);
        if (roofs.has(id)) continue;
        const top = y + h * 0.84;
        roofs.set(id, top + 4);
        dummy.position.set(x, top, z);
        dummy.scale.set(36, 1.7, 45);
        dummy.updateMatrix();
        roofCaps.setMatrixAt(blocks, dummy.matrix);
        dummy.position.set(x - 4, top + 2, z + 5);
        dummy.scale.set(11, 4, 15);
        dummy.updateMatrix();
        roofUnits.setMatrixAt(blocks++, dummy.matrix);
      }
      dummy.position.set(x, y + h * 0.34, z);
      dummy.scale.set(city ? 35 : h * 0.65, h, city ? 44 : h * 0.65);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(
        n++,
        new T.Color(city ? 0xb2aa9a : 0x274532).multiplyScalar(
          0.55 + hash(i, 8) * 0.6,
        ),
      );
    }
    mesh.count = n;
    scene.add(mesh);
  }
  roofCaps.count = roofUnits.count = blocks;
  scene.add(roofCaps, roofUnits);
  if (sea)
    for (let j = 0; j < 30; j++) {
      const x = j < 10 ? 450 + (j % 3) * 390 : (hash(j, k + 9) - 0.5) * 61000,
        z = j < 10 ? 900 - j * 860 : (hash(j, k + 7) - 0.5) * 61000;
      if (height(x, z) > -35 || surface(x, z) > 0) continue;
      const ship = new T.Group();
      loft(
        ship,
        dark,
        [
          [-124, 4, 0.2, 8],
          [-100, 4, 16, 11],
          [-58, 4, 21, 12],
          [91, 4, 20, 12],
          [117, 4, 15, 10],
          [118, 4, 0.2, 5],
        ],
        14,
      );
      box(ship, 0x404b54, -18, 30, 12, 13, 4, 50);
      box(ship, dark, -18, 48, 10, 12, 1.2, 4);
      part(ship, new T.SphereGeometry(3.6, 10, 8), white, -18, 39, 20);
      for (const s of [-1, 1]) {
        box(ship, white, s * 26, 16.1, 0, 0.8, 0.25, 236);
        for (let i = 0; i < 10; i++)
          box(ship, 0xe8b746, 8 + s * 8, 16.2, 95 - i * 21, 0.6, 0.3, 12);
      }
      for (let i = 0; i < 5; i++)
        box(ship, white, 7, 16.1, 74 + i * 5, 18, 0.28, 0.8);
      box(ship, 0x747f83, 0, 14, 0, 55, 4, 246);
      box(ship, white, -18, 23, 12, 12, 19, 51);
      box(ship, dark, -18, 43, 10, 2, 32, 2);
      box(ship, white, 8, 16.2, 0, 1, 0.4, 218);
      batch(ship);
      ship.position.set(x, 0, z);
      ship.rotation.y = j * 0.28;
      scene.add(ship);
      ships.push(ship);
    }
  const zenith = sky.material.uniforms.zenith.value,
    seaLevel = zenith.clone(),
    upper = new T.Color(0x081635);
  function update(camera) {
    const altitude = max(0, camera.position.y);
    scene.fog.density = 1 / (12000 + Math.min(altitude * 1.6, 24000));
    zenith
      .copy(seaLevel)
      .lerp(upper, T.MathUtils.smoothstep(altitude, 3000, 19000));
    if (camera.far < altitude + 100000) {
      camera.far = altitude * 2 + 150000;
      camera.updateProjectionMatrix();
    }
  }
  return { sky, sea, height: obstacle, update };
}
