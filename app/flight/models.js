import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// length, span, wing root leading edge, tip sweep, tip chord, engines,
// fins, layout, maximum level speed (m/s), stall speed, roll rate
export const fleet = {
  "歼-20": [
    20.4,
    13.5,
    0.33,
    0.38,
    0.08,
    2,
    2,
    "canard stealth",
    660,
    75,
    2.25,
  ],
  "歼-7": [14.9, 8.3, 0.3, 0.43, 0.045, 1, 1, "cone delta", 580, 80, 2.7],
  "歼-8": [21.6, 9.34, 0.39, 0.34, 0.05, 2, 1, "delta", 640, 84, 1.8],
  "歼-10": [16.9, 9.75, 0.36, 0.39, 0.06, 1, 1, "canard", 610, 68, 2.8],
  "歼-11": [21.9, 14.7, 0.32, 0.3, 0.12, 2, 2, "flanker", 655, 69, 2.35],
  "歼-15": [22.3, 15, 0.34, 0.29, 0.13, 2, 2, "flanker canard", 620, 63, 2.15],
  "歼-16": [
    21.9,
    14.7,
    0.31,
    0.32,
    0.105,
    2,
    2,
    "flanker tandem",
    620,
    70,
    2.1,
  ],
  "歼轰-7": [22.3, 12.8, 0.35, 0.255, 0.13, 2, 1, "tandem", 500, 82, 1.6],
  "歼-35": [17.3, 11.5, 0.32, 0.31, 0.11, 2, 2, "stealth", 585, 68, 2.6],
  "FC-31": [16.9, 11.5, 0.33, 0.29, 0.105, 2, 2, "stealth", 600, 71, 2.45],
  "F-4": [19.2, 11.7, 0.34, 0.305, 0.14, 2, 1, "tandem", 640, 80, 2.1],
  "F-5": [14.45, 8.13, 0.41, 0.19, 0.135, 2, 1, "light", 490, 66, 2.95],
  "F-14": [19.1, 19.55, 0.36, 0.25, 0.12, 2, 2, "swing tandem", 680, 68, 1.95],
  "F-15": [19.45, 13.05, 0.29, 0.31, 0.15, 2, 2, "eagle", 710, 72, 2.45],
  "F-16": [15.06, 9.96, 0.31, 0.295, 0.125, 1, 1, "light", 600, 64, 3.25],
  "F-18": [17.1, 12.3, 0.34, 0.21, 0.15, 2, 2, "navy", 530, 60, 2.8],
  "F-22": [18.92, 13.56, 0.265, 0.35, 0.095, 2, 2, "stealth", 675, 65, 2.7],
  "F-35": [15.67, 10.7, 0.32, 0.315, 0.1, 1, 2, "stealth", 485, 68, 2.45],
  "F-117": [20.1, 13.2, 0.12, 0.66, 0.055, 2, 2, "facet stealth", 290, 80, 1.1],
  "F-18C": [17.07, 11.43, 0.36, 0.205, 0.16, 2, 2, "navy", 545, 62, 2.85],
  "MiG-21": [14.7, 7.15, 0.32, 0.425, 0.035, 1, 1, "cone delta", 600, 81, 2.6],
  "MiG-23": [16.7, 13.96, 0.34, 0.22, 0.125, 1, 1, "swing", 660, 79, 2],
  "MiG-29": [17.32, 11.36, 0.32, 0.3, 0.14, 2, 2, "flanker", 675, 66, 2.9],
  "MiG-31": [22.69, 13.46, 0.35, 0.235, 0.165, 2, 2, "tandem", 815, 91, 1.45],
  "MiG-35": [17.3, 12, 0.31, 0.305, 0.15, 2, 2, "flanker tandem", 665, 64, 2.7],
  "Su-27": [21.94, 14.7, 0.315, 0.3, 0.125, 2, 2, "flanker", 670, 68, 2.35],
  "Su-30": [
    21.94,
    14.7,
    0.335,
    0.29,
    0.125,
    2,
    2,
    "flanker canard tandem",
    600,
    68,
    2.25,
  ],
  "Su-33": [
    21.19,
    14.7,
    0.32,
    0.305,
    0.14,
    2,
    2,
    "flanker canard",
    615,
    62,
    2.15,
  ],
  "Su-35": [21.9, 15.3, 0.305, 0.315, 0.115, 2, 2, "flanker", 690, 63, 2.6],
  "Su-57": [
    20.1,
    14.1,
    0.26,
    0.35,
    0.115,
    2,
    2,
    "flanker stealth",
    680,
    67,
    2.6,
  ],
  "P-40": [9.66, 11.38, 0.22, 0.12, 0.17, 1, 1, "prop", 162, 39, 1.8],
  F4F: [8.76, 11.58, 0.24, 0.085, 0.2, 1, 1, "prop radial", 142, 36, 1.65],
  SBD: [10.06, 12.65, 0.23, 0.095, 0.17, 1, 1, "prop tandem", 114, 34, 1.45],
  "B-17": [22.66, 31.62, 0.31, 0.1, 0.15, 4, 1, "prop heavy", 128, 43, 0.7],
  PBY: [19.47, 31.7, 0.32, 0.05, 0.18, 2, 1, "prop high", 87, 32, 0.55],
  "A6M Zero": [9.06, 12, 0.22, 0.14, 0.13, 1, 1, "prop radial", 150, 32, 2.1],
  "Ki-43": [8.92, 10.84, 0.225, 0.125, 0.135, 1, 1, "prop", 147, 33, 2.25],
  D3A: [10.19, 14.37, 0.25, 0.115, 0.145, 1, 1, "prop tandem", 108, 34, 1.45],
  G4M: [19.97, 24.89, 0.305, 0.11, 0.145, 2, 1, "prop heavy", 120, 41, 0.84],
  E13A: [
    11.3,
    14.5,
    0.26,
    0.09,
    0.165,
    1,
    1,
    "prop float tandem",
    105,
    32,
    1.25,
  ],
};
export const V = (...a) => new T.Vector3(...a);
export function part(parent, geometry, color, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(
    geometry,
    color.isMaterial
      ? color
      : new T.MeshStandardMaterial({
          color,
          metalness: 0.33,
          roughness: 0.53,
          side: T.DoubleSide,
        }),
  );
  parent.add(mesh);
  mesh.position.set(x, y, z);
  return mesh;
}
export function box(g, c, x, y, z, w, h, d) {
  return part(g, new T.BoxGeometry(w, h, d), c, x, y, z);
}
export function ball(g, c, x, y, z, w, h, d) {
  const m = part(g, new T.SphereGeometry(1, 24, 12), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function tube(g, c, points, r) {
  return part(
    g,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      Math.max(12, points.length * 2),
      r,
      8,
      false,
    ),
    c,
  );
}
// Cross sections along the longitudinal axis. Each station specifies centre height and elliptical radii.
function loft(g, c, rings, n = 20) {
  const vertices = [],
    indices = [];
  rings.forEach(([z, y, w, h], i) => {
    for (let j = 0; j < n; j++) {
      const a = (j * Math.PI * 2) / n;
      vertices.push(w * Math.cos(a), y + h * Math.sin(a), z);
      const k = i * n + j,
        b = i * n + ((j + 1) % n);
      if (i) indices.push(k - n, b - n, k, b - n, b, k);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return part(g, geo, c);
}
function panel(g, c, points, h) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const geo = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return part(g, geo, c);
}
// Batch static parts by finish to keep draw calls bounded.
export function batch(g) {
  g.updateMatrixWorld(true);
  const groups = new Map();
  for (const m of [...g.children]) {
    if (!m.isMesh) continue;
    const k = m.material.color.getHex();
    if (!groups.has(k)) groups.set(k, { mat: m.material, geos: [] });
    const group = groups.get(k),
      geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    geo.deleteAttribute("uv");
    geo.applyMatrix4(m.matrix);
    group.geos.push(geo);
    g.remove(m);
  }
  for (const { mat, geos } of groups.values())
    part(g, mergeGeometries(geos), mat);
}

// Cambered, tapered airfoil stations. Coordinates are in airframe space.
function airfoil(g, color, sections) {
  const pts = [],
    idx = [],
    N = 40;
  sections.forEach(([x, y, front, back, t], i) => {
    for (let j = 0; j < N; j++) {
      const a = (j * 2 * Math.PI) / N,
        u = (1 - Math.cos(a)) / 2;
      pts.push(
        x,
        y + t * Math.sin(a) * (1 - 0.76 * u),
        front + u * (back - front),
      );
      const k = i * N + j,
        b = i * N + ((j + 1) % N);
      if (i) idx.push(k - N, b - N, k, b - N, b, k);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return part(g, geo, color);
}
export function missileModel() {
  const m = new T.Group();
  loft(
    m,
    0xe7e9e4,
    [
      [-1.81, 0, 0.012, 0.012],
      [-1.63, 0, 0.068, 0.068],
      [-1.36, 0, 0.114, 0.114],
      [1.38, 0, 0.114, 0.114],
      [1.52, 0, 0.094, 0.094],
    ],
    24,
  );
  for (const [z, c] of [
    [-1.33, 0x293038],
    [-0.84, 0xf3ac23],
    [0.68, 0x924726],
    [1.51, 0x363a41],
  ]) {
    part(
      m,
      new T.CylinderGeometry(0.118, 0.118, 0.083, 20),
      c,
      0,
      0,
      z,
    ).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++) {
    for (const [z, r, len] of [
      [0.81, 0.41, 0.58],
      [-0.7, 0.24, 0.36],
    ]) {
      panel(
        m,
        0x687480,
        [
          [0.09, z],
          [r, z + len * 0.63],
          [r, z + len],
          [0.09, z + len],
        ],
        0.022,
      ).rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    }
  }
  batch(m);
  return m;
}
export function aircraft(name) {
  const [l, b, root, sweep, chord, count, fins, layout] = fleet[name],
    has = (k) => layout.includes(k),
    prop = has("prop"),
    stealth = has("stealth");
  const g = new T.Group(),
    skin = has("facet")
      ? 0x293239
      : prop
        ? 0x596248
        : has("flanker")
          ? 0x829cae
          : stealth
            ? 0x697984
            : 0xaebbc2;
  const trim = new T.Color(skin).multiplyScalar(0.63).getHex(),
    black = 0x1c262b,
    metal = 0x414d53,
    glass = 0x143444;
  const w = l * (prop ? 0.067 : has("light") ? 0.042 : stealth ? 0.065 : 0.044),
    h = l * (prop ? 0.054 : 0.045),
    cz = -l * (prop ? 0.09 : 0.274),
    cw = prop ? w * 0.58 : Math.min(0.56, w * 0.69),
    cl = l * (has("tandem") ? 0.123 : 0.081);
  const rings = [
    [
      -0.5,
      0,
      prop || has("cone") ? 0.83 : 0.01,
      prop || has("cone") ? 0.84 : 0.01,
    ],
    [-0.41, 0, 0.62, 0.61],
    [-0.29, 0.08, 0.85, 0.88],
    [-0.15, 0.05, 1, 1],
    [0.08, 0, 1, 0.93],
    [0.29, 0, prop ? 0.6 : 0.9, prop ? 0.65 : 0.86],
    [0.49, 0, prop ? 0.13 : count === 1 ? 0.59 : 0.34, prop ? 0.25 : 0.53],
  ];
  const chin = name === "F-16" || name === "歼-10";
  const narrow = name === "歼-8" || has("cone");
  const fighter = [
    [-0.51, -0.28, 0.008, 0.008],
    [-0.484, -0.22, 0.29, 0.22],
    [-0.437, -0.13, 0.6, 0.52],
    [-0.376, -0.05, 0.7, 0.67],
    [-0.31, 0.025, 0.82, 0.8],
    [-0.24, 0.035, 0.94, 0.95],
    [-0.14, 0, 1, 1.04],
    [-0.045, 0, 1.04, 1.02],
    [0.08, 0, 1, 0.96],
    [0.21, 0, 0.95, 0.87],
    [0.31, 0, 0.82, 0.75],
    [0.405, -0.14, count === 1 ? 0.8 : 0.46, 0.55],
    [0.47, -0.26, count === 1 ? 0.7 : 0.22, count === 1 ? 0.49 : 0.24],
    [0.487, -0.26, 0.04, 0.04],
  ];
  const stations = (prop || has("cone") ? rings : fighter).map(
    ([z, y, a, d]) => [z * l, y * h, a * w, d * h],
  );
  const split = prop || has("cone") ? 1 : 3;
  loft(g, trim, stations.slice(0, split + 1), 32);
  loft(g, skin, stations.slice(split), has("facet") ? 8 : 36);
  if (has("cone")) {
    part(g, new T.CircleGeometry(w * 0.82, 32), black, 0, 0, -l * 0.5);
    ball(g, trim, 0, 0, -l * 0.496, w * 0.55, h * 0.55, l * 0.075);
  }
  if (!prop) {
    if (!stealth)
      part(
        g,
        new T.CylinderGeometry(0.008, 0.029, 0.97, 10),
        metal,
        0,
        -0.28 * h,
        -l * 0.522,
      ).rotation.x = -Math.PI / 2;
    loft(g, skin, [
      [-0.22 * l, 0.66 * h, cw * 0.77, h * 0.36],
      [-0.12 * l, 0.73 * h, cw * 0.86, h * 0.47],
      [0.09 * l, 0.68 * h, cw * 0.54, h * 0.3],
      [0.31 * l, 0.57 * h, 0.07, 0.1],
    ]);
    // Intake lips, recessed ducts and diverter plates.
    if (!has("cone"))
      for (const side of chin ? [0] : [-1, 1]) {
        const x = side * w * (narrow ? 0.95 : 1.18),
          y = chin ? -h * 1.03 : has("flanker") ? -h * 0.68 : -h * 0.18,
          z = l * (chin ? -0.215 : has("flanker") ? -0.134 : -0.205);
        const a = w * (chin ? 0.99 : narrow ? 0.5 : 0.66),
          d = h * (chin ? 0.47 : narrow ? 0.62 : 0.69);
        const n = stealth ? 6 : 32;
        loft(
          g,
          skin,
          [
            [z, y, a, d],
            [z + 0.14, y, a * 1.03, d * 1.04],
            [0.015 * l, y * 0.82, a * 1.16, d * 1.15],
            [0.26 * l, y * 0.48, a * 0.73, d * 0.81],
            [0.41 * l, y * 0.42, a * 0.07, d * 0.3],
          ],
          n,
        ).position.x = x;
        const rim = part(
          g,
          new T.RingGeometry(0.85, 1.035, n),
          trim,
          x,
          y,
          z - 0.012,
        );
        rim.scale.set(a, d, 1);
        const inset = part(
          g,
          new T.CircleGeometry(0.875, n),
          0x080f14,
          x,
          y,
          z - 0.016,
        );
        inset.scale.set(a, d, 1);
        if (side)
          box(g, trim, x - side * a * 0.7, y, z + 0.35, 0.038, d * 2, 0.86);
      }
  }
  const canopy = [
    [-1, 0.69, 0.025, 0.02],
    [-0.83, 0.805, 0.57, 0.21],
    [-0.53, 0.89, 0.9, 0.41],
    [-0.17, 0.93, 1, 0.535],
    [0.28, 0.96, 0.98, 0.55],
    [0.65, 0.965, 0.87, 0.435],
    [1, 0.94, 0.61, 0.16],
    [1.13, 0.91, 0.08, 0.02],
  ];
  loft(
    g,
    glass,
    canopy.map(([z, y, a, d]) => [cz + cl * z, h * y, cw * a, h * d]),
    32,
  );
  for (const [z, y, a, d] of [canopy[2], canopy[5]]) {
    tube(
      g,
      metal,
      Array.from({ length: 19 }, (_, j) => {
        const r = (Math.PI * j) / 18;
        return V(cw * a * Math.cos(r), h * (y + d * Math.sin(r)), cz + z * cl);
      }),
      0.025,
    );
  }
  if (!prop && count === 2)
    for (const side of [-1, 1]) {
      const x = side * l * (has("flanker") ? 0.072 : 0.046);
      loft(
        g,
        skin,
        [
          [-0.18 * l, 0.02, 0.11, 0.07],
          [-0.07 * l, 0, w * 0.83, h * 0.66],
          [0.12 * l, 0, w * 1.03, h * 0.83],
          [0.29 * l, 0, w * 0.93, h * 0.76],
          [0.435 * l, -0.12, w * 0.62, h * 0.47],
        ],
        24,
      ).position.x = x;
    }
  const finsToMark = [];
  const rotors = [],
    stores = [];
  for (const s of [-1, 1]) {
    const tip = b * 0.5 * s,
      front = (root - 0.5) * l,
      end = front + sweep * l,
      rear =
        front +
        l *
          (prop
            ? 0.31
            : has("delta") || has("canard")
              ? 0.49
              : has("facet")
                ? 0.77
                : 0.36),
      back = end + l * chord;
    const wing = new T.Group();
    g.add(wing);
    wing.position.set(s * w * 0.45, has("high") ? h * 1.45 : 0, front);
    const span = tip - s * w * 0.45;
    if (!prop && !narrow && !has("facet")) {
      const reach = has("flanker") || has("navy") || chin ? 0.285 : 0.215;
      airfoil(g, skin, [
        [s * w * 0.44, 0.045, -l * reach, rear, h * 0.47],
        [s * b * 0.137, 0.035, front - 0.025 * l, rear - 0.018 * l, h * 0.18],
        [s * b * 0.27, 0.035, front + sweep * l * 0.54, back - 0.03 * l, 0.02],
      ]);
    }
    airfoil(wing, skin, [
      [0, 0, 0, rear - front, h * 0.23],
      [
        span * 0.38,
        0.032,
        (end - front) * 0.38,
        (rear - front) * 0.62 + (back - front) * 0.38,
        h * 0.15,
      ],
      [span * 0.985, 0.053, (end - front) * 0.985, back - front, 0.055],
      [span, 0.053, end - front, back - front, 0.005],
    ]);
    panel(
      wing,
      trim,
      [
        [0, rear - front - 0.12 * l],
        [span * 0.94, back - front - 0.035 * l],
        [span * 0.94, back - front - 0.009 * l],
        [0, rear - front - 0.009 * l],
      ],
      l * 0.0042,
    );
    for (let i = 1; i <= 3; i++) {
      const f = i * 0.215;
      box(
        wing,
        trim,
        span * f,
        l * 0.0055,
        (2 * sweep * l * f + (rear - front) * (1 - f) + l * chord * f) * 0.5,
        0.018,
        0.012,
        (rear - front) * (1 - f) + l * chord * f,
      );
    }
    const insignia = part(
      wing,
      new T.RingGeometry(0.215, 0.38, 32),
      name.startsWith("歼") || name === "A6M Zero" ? 0xbe3527 : 0x374858,
      span * 0.67,
      h * 0.089 + 0.06,
      sweep * l * 0.67 + l * 0.072,
    );
    insignia.rotation.x = -Math.PI / 2;
    if (!prop) {
      const emblem = Array.from({ length: 10 }, (_, j) => {
        const angle = (j * Math.PI) / 5,
          r = j % 2 ? 0.092 : 0.21;
        return [
          insignia.position.x + r * Math.sin(angle),
          insignia.position.z - r * Math.cos(angle),
        ];
      });
      panel(
        wing,
        name.startsWith("歼") ? 0xb13a2d : 0xece7dc,
        emblem,
        0.006,
      ).position.y = insignia.position.y + 0.002;
      // Actuator fairings under the trailing edge.
      for (const f of [0.36, 0.58, 0.81])
        ball(
          wing,
          trim,
          span * f,
          -0.046,
          (rear - front) * (1 - f) + (back - front) * f - 0.24,
          0.066,
          0.081,
          0.49,
        );
    }
    batch(wing);
    if (has("swing")) rotors.push(wing);
    if (!has("swing")) {
      for (const m of [...wing.children]) g.attach(m);
      g.remove(wing);
    }
    if (!has("facet") && (!has("canard") || has("flanker")))
      panel(
        g,
        skin,
        [
          [0, l * 0.25],
          [s * b * 0.235, l * (prop ? 0.38 : 0.423)],
          [s * b * 0.221, l * 0.494],
          [0, l * 0.455],
        ],
        0.105,
      ).position.y = h * 0.22;
    if (has("canard"))
      panel(
        g,
        trim,
        [
          [0, -l * 0.23],
          [s * b * 0.23, -l * 0.105],
          [s * b * 0.18, -l * 0.066],
          [0, -l * 0.099],
        ],
        0.09,
      ).position.y = 0.31;
    if (fins === 2 || s === 1) {
      const fin = panel(
        g,
        skin,
        [
          [0, l * 0.193],
          [s * l * 0.147, l * 0.365],
          [s * l * 0.134, l * 0.448],
          [0, l * 0.475],
        ],
        0.116,
      );
      fin.rotation.z =
        s * (Math.PI / 2 - (stealth ? 0.43 : fins === 2 ? 0.15 : 0));
      fin.position.set(fins === 1 ? 0 : s * l * 0.083, 0.26, 0);
      finsToMark.push({ x: fin.position.x, angle: fin.rotation.z, s });
      const stripe = box(g, trim, 0, 0, l * 0.407, 0.13, l * 0.016, l * 0.078);
      stripe.position.x =
        fin.position.x + s * l * 0.126 * Math.cos(fin.rotation.z);
      stripe.position.y = 0.26 + l * 0.126 * Math.abs(Math.sin(fin.rotation.z));
      stripe.rotation.z = fin.rotation.z - (s * Math.PI) / 2;
    }
    if (!prop && !stealth) {
      for (const f of [0.29, 0.395, 0.202, 0.464]) {
        const x = b * f * s,
          z = front + sweep * l * f * 2 + 0.58;
        box(g, metal, x, -0.18, z, 0.1, 0.36, 1.2);
        const rail = missileModel();
        rail.position.set(x, -0.46, z);
        g.add(rail);
        stores.push(rail);
      }
    }
    if (!prop) {
      // Louvered intake shoulders and wingtip position lights.
      for (let i = 0; i < 7; i++)
        box(
          g,
          metal,
          s * w * 0.96,
          0.09,
          l * (-0.1 + i * 0.009),
          0.07,
          0.38,
          0.055,
        ).rotation.x = -0.33;
      const lamp = ball(
        g,
        s === 1 ? 0x32f8aa : 0xff3629,
        tip,
        0.08,
        end + chord * l * 0.4,
        0.065,
        0.06,
        0.14,
      );
      lamp.material.emissive.copy(lamp.material.color);
    }
    if (has("float")) ball(g, trim, s * 1.7, -1.66, 0, 0.38, 0.41, 3.65);
  }
  for (let i = 0; i < count; i++) {
    const x =
      (i - (count - 1) * 0.5) *
      (prop ? b * 0.205 : l * (has("flanker") ? 0.145 : 0.092));
    const r = prop ? h * 0.58 : l * (count === 1 ? 0.037 : 0.031);
    if (prop) {
      const z = count === 1 ? -l * 0.51 : -l * 0.28,
        y = has("high") ? h * 1.5 : 0;
      ball(g, trim, x, y, z + 0.85, r, r, 1.25);
      const rotor = new T.Group();
      rotor.position.set(x, y, z - 0.35);
      g.add(rotor);
      rotors.push(rotor);
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094;
        ball(
          rotor,
          black,
          Math.sin(a) * 0.8,
          Math.cos(a) * 0.8,
          0,
          0.1,
          0.8,
          0.045,
        ).rotation.z = -a;
      }
      ball(g, metal, x, y, z - 0.38, 0.23, 0.23, 0.31);
    } else {
      const y = -h * 0.29;
      loft(g, trim, [
        [-0.1 * l, y, r * 0.34, r * 0.41],
        [0.045 * l, y, r * 1.34, r * 1.17],
        [0.39 * l, y, r * 1.05, r],
        [0.465 * l, y, r, r],
      ]).position.x = x;

      for (let j = 0; j < 18; j++) {
        const a = (j * Math.PI) / 9;
        box(
          g,
          j % 2 ? metal : trim,
          x + Math.sin(a) * r,
          y + Math.cos(a) * r,
          l * 0.46,
          r * 0.29,
          0.05,
          l * 0.045,
        ).rotation.z = -a;
      }
      for (const [z, rad, color] of [
        [0.46, 1, metal],
        [0.485, 0.94, black],
        [0.489, 0.75, 0xc36330],
        [0.491, 0.47, 0xffce77],
      ]) {
        const m = part(
          g,
          new T.CylinderGeometry(
            rad * r,
            rad * r * 1.05,
            z === 0.46 ? l * 0.05 : 0.055,
            20,
          ),
          color,
          x,
          y,
          l * z,
        );
        m.rotation.x = Math.PI / 2;
        if (z > 0.485) m.material.emissive.setHex(color);
      }
    }
  }
  batch(g);
  // Project panel seams onto the skin in aircraft space so they stay
  // attached through rolls and changes in camera position.
  g.traverse((m) => {
    if (!m.isMesh) return;
    const color = m.material.color.getHex();
    if (color === glass) {
      m.material = new T.ShaderMaterial({
        vertexShader: `varying vec3 N;varying vec3 eye;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
        }`.replace(
          "varying vec3 N;",
          "#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 N;",
        ),
        fragmentShader: `#include <logdepthbuf_pars_fragment>
        varying vec3 N;varying vec3 eye;
        void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(N),v=normalize(eye),r=reflect(-v,n);
        float fres=pow(1.-abs(dot(n,v)),3.);
        vec3 c=mix(vec3(.012,.024,.035),vec3(.16,.32,.44),smoothstep(.08,.48,r.y));
        c+=fres*vec3(.38,.35,.2)+vec3(.85)*pow(max(0.,dot(r,normalize(vec3(-.4,.72,.58)))),25.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`,
      });
    }
    if (color !== skin && color !== trim) return;
    const positions = m.geometry.attributes.position;
    const coords = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        y = positions.getY(i),
        z = positions.getZ(i);
      coords.push(x + 0.46 * y, z - 0.16 * Math.abs(x));
    }
    m.geometry.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
    m.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec2 plate;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nplate=uv;",
        );
      shader.fragmentShader =
        "varying vec2 plate;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 cell=plate*vec2(.78,.46);
        vec2 margin=abs(fract(cell)-.5);
        float d=.5-max(margin.x,margin.y);
        float width=max(fwidth(d),.001);
        float seam=(1.-smoothstep(.001,.006+width,d))*min(1.,.012/width);
        float panel=fract(sin(dot(floor(cell),vec2(17.13,47.7)))*1234.);
        float camo=sin(plate.x*1.6+cos(plate.y*1.35))+cos(plate.y*1.18+sin(plate.x*1.2));
        diffuseColor.rgb*=1.16-.09*panel-.64*seam-.19*smoothstep(.17,.27,camo);
        diffuseColor.rgb+=.045*smoothstep(1.16,1.23,camo);
      `,
        );
    };
  });
  // Paint the unit number on both faces of each stabilizer.
  if (typeof document !== "undefined") {
    const label = document.createElement("canvas");
    label.width = 256;
    label.height = 128;
    const ctx = label.getContext("2d");
    ctx.textAlign = "center";
    ctx.fillStyle = prop ? "#edece4" : "#283642";
    ctx.font = "bold 72px monospace";
    ctx.fillText(String(201 + Object.keys(fleet).indexOf(name)), 128, 99);
    ctx.fillRect(55, 18, 146, 7);
    const tex = new T.CanvasTexture(label);
    tex.colorSpace = T.SRGBColorSpace;
    for (const { x, angle, s } of finsToMark)
      for (const face of [-1, 1]) {
        const m = part(
          g,
          new T.PlaneGeometry(l * 0.098, l * 0.049),
          new T.MeshBasicMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
          }),
        );
        const dx = s * l * 0.085,
          dy = face > 0 ? 0.118 : -0.002;
        m.position.set(
          x + dx * Math.cos(angle) - dy * Math.sin(angle),
          0.26 + dx * Math.sin(angle) + dy * Math.cos(angle),
          l * 0.385,
        );
        m.rotation.order = "ZXY";
        m.rotation.z = angle - (s * Math.PI) / 2;
        m.rotation.y = (-s * face * Math.PI) / 2;
      }
  }
  const order = [0, 2, 4, 6, 1, 3, 5, 7];
  g.userData.hardpoint = (n) =>
    stores[order.indexOf(n - 1)]?.position.clone() ??
    V((n % 2 ? 1 : -1) * w, -h, 0);
  g.userData.load = (count) =>
    stores.forEach((rack, i) => {
      rack.visible = order[i] < count;
    });
  g.userData.load(4);
  g.userData.animate = (t, v) =>
    rotors.forEach((a) => {
      if (prop) a.rotation.z = t * 37;
      else
        a.rotation.y =
          -Math.sign(a.position.x) *
          T.MathUtils.clamp((v - 170) / 500, 0, 0.65);
    });
  return g;
}
