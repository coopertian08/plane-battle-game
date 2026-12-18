import * as T from "three";
import { part, box, batch } from "./models.js";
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
  scene.fog = new T.FogExp2(haze, 0.000111);
  scene.background = new T.Color(haze);
  scene.add(new T.HemisphereLight(0xe8f5ff, 0xb0a394, 1.63));
  const sun = new T.DirectionalLight(evening ? 0xffd298 : 0xfff1d9, 2.55);
  sun.position.set(-0.62, evening ? 0.28 : 0.68, -0.86);
  scene.add(sun);
  const sky = part(
    scene,
    new T.SphereGeometry(35000, 48, 24),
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
    const flat = T.MathUtils.smoothstep(
      max(abs(x - baseX) - 420, abs(z) - 1690),
      0,
      860,
    );
    return 24 + (y - 24) * flat;
  }
  const grid = new T.PlaneGeometry(
    40000,
    40000,
    low ? 152 : 384,
    low ? 152 : 384,
  );
  grid.rotateX(-Math.PI / 2);
  const pos = grid.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z);
    pos.setY(i, y);
    const grass = desert ? 0xb37c4f : snow ? 0x475743 : 0x446244;
    const c = new T.Color(grass).lerp(
      new T.Color(desert ? 0xe6bd89 : 0x98a15e),
      noise(x / 550, z / 550) * 0.7,
    );
    if (sea && y < 16) c.set(0xdbc696);
    if (y > (snow ? 740 : 540) + noise(x / 230, z / 230) * 210)
      c.set(snow ? 0xe4eef3 : desert ? 0x845139 : 0x797969);
    c.multiplyScalar(0.7 + hash(x, z) * 0.38);
    colors.push(...c.toArray());
  }
  grid.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  grid.computeVertexNormals();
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
  map.repeat.set(56, 56);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  part(scene, grid, new T.MeshLambertMaterial({ vertexColors: true, map }));
  if (sea) {
    const water = new T.PlaneGeometry(50000, 50000, 1, 1);
    water.rotateX(-Math.PI / 2);
    const waves = map.clone();
    waves.repeat.set(120, 630);
    waves.needsUpdate = true;
    part(
      scene,
      water,
      new T.MeshPhongMaterial({
        color: 0x20718a,
        specular: 0xd2e8ee,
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
  batch(base);
  base.position.set(baseX, 25, 0);
  scene.add(base);
  // Sample the same two triangles as PlaneGeometry, including the diagonal.
  const nseg = grid.parameters.widthSegments;
  function surface(x, z) {
    const u = T.MathUtils.clamp((x / 40000 + 0.5) * nseg, 0, nseg - 0.0001);
    const v = T.MathUtils.clamp((z / 40000 + 0.5) * nseg, 0, nseg - 0.0001);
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
    for (const ship of ships) {
      const dx = x - ship.position.x,
        dz = z - ship.position.z,
        a = ship.rotation.y;
      if (
        abs(dx * cos(a) - dz * sin(a)) < 28 &&
        abs(dx * sin(a) + dz * cos(a)) < 124
      )
        y = max(y, 17);
    }
    return y;
  }
  const dummy = new T.Object3D();
  for (const city of [true, false]) {
    const mesh = new T.InstancedMesh(
      city ? new T.BoxGeometry() : new T.ConeGeometry(0.42, 1, 6),
      new T.MeshLambertMaterial(),
      city ? (low ? 430 : 1500) : low ? 1450 : 8500,
    );
    let n = 0;
    for (let i = 0; i < mesh.instanceMatrix.count; i++) {
      const x = city
          ? (floor(hash(i, 1) * 90) - 45) * 68
          : (hash(i, 2) - 0.5) * 16000,
        z = city
          ? (floor(hash(i, 3) * 85) - 45) * 74 - 2500
          : (hash(i, 4) - 0.5) * 16000;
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
        const id = (x / 68) * 1000 + (z + 2500) / 74;
        roofs.set(id, max(roofs.get(id) || 0, y + h * 0.84));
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
  if (sea)
    for (let j = 0; j < 10; j++) {
      const x = 450 + (j % 3) * 390,
        z = 900 - j * 860;
      if (height(x, z) > -20) continue;
      const ship = new T.Group();
      box(ship, dark, 0, 4, 0, 36, 17, 235);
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
  return { sky, height: obstacle };
}
