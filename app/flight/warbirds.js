import * as T from "three";
import {
  V,
  part,
  ball,
  box,
  tube,
  loft,
  airfoil,
  panel,
  batch,
} from "./models.js";

// Individual planforms. Wing stations give span fraction, leading/trailing
// edges relative to the datum and dihedral rise. Engine stations are in metres.
export const plans = {
  "P-40": {
    paint: 0x657149,
    wing: [
      [0, -2.8, 0.33, 0],
      [0.28, -2.65, 0.31, 0],
      [0.87, -1.84, -0.12, 0.43],
      [0.97, -1.58, -0.31, 0.5],
      [1, -1.31, -0.64, 0.52],
    ],
    y: -0.39,
    cabin: [-1.86, 0.25],
    motors: [[0, -4.76, 0.56, 1.56]],
    tail: 1.97,
    fin: 1.55,
  },
  F4F: {
    paint: 0x537491,
    wing: [
      [0, -2.12, 0.38, 0],
      [0.35, -2.08, 0.44, 0.03],
      [0.87, -1.79, 0.1, 0.27],
      [0.98, -1.63, -0.18, 0.32],
      [1, -1.49, -0.46, 0.34],
    ],
    y: 0.02,
    cabin: [-1.67, 0.24],
    motors: [[0, -4.36, 0.7, 1.51]],
    tail: 1.82,
    fin: 1.63,
  },
  SBD: {
    paint: 0x50677f,
    wing: [
      [0, -2.45, 0.87, 0],
      [0.27, -2.41, 0.79, 0],
      [0.84, -1.64, 0.17, 0.55],
      [0.96, -1.39, -0.12, 0.66],
      [1, -1, -0.58, 0.69],
    ],
    y: -0.48,
    cabin: [-2, 1.32],
    motors: [[0, -4.97, 0.71, 1.61]],
    tail: 2.21,
    fin: 1.77,
  },
  "B-17": {
    paint: 0x8b9793,
    wing: [
      [0, -4.81, 1.76, 0],
      [0.33, -4.04, 1.41, 0.38],
      [0.66, -3.23, 1.14, 0.82],
      [0.95, -2.39, 0.73, 1.22],
      [1, -1.92, 0.23, 1.26],
    ],
    y: -0.22,
    cabin: [-7.92, -4.93],
    motors: [
      [-9.28, -5.12, 0.77, 1.79],
      [-4.65, -6.01, 0.81, 1.79],
      [4.65, -6.01, 0.81, 1.79],
      [9.28, -5.12, 0.77, 1.79],
    ],
    tail: 6.62,
    fin: 4.52,
  },
  PBY: {
    paint: 0x68849b,
    wing: [
      [0, -3.65, 1.3, 0],
      [0.57, -3.65, 1.3, 0],
      [0.92, -2.97, 0.66, 0.44],
      [0.99, -2.46, 0.21, 0.52],
      [1, -2.31, -0.37, 0.54],
    ],
    y: 2.13,
    cabin: [-7.67, -4.92],
    motors: [
      [-3.88, -5.12, 0.78, 1.75],
      [3.88, -5.12, 0.78, 1.75],
    ],
    tail: 4.98,
    fin: 4.05,
  },
  "A6M Zero": {
    paint: 0x36594b,
    wing: [
      [0, -2.59, 0.43, 0],
      [0.27, -2.39, 0.26, 0.1],
      [0.84, -1.55, -0.15, 0.56],
      [0.96, -1.28, -0.31, 0.66],
      [1, -0.93, -0.64, 0.69],
    ],
    y: -0.41,
    cabin: [-1.84, 0.73],
    motors: [[0, -4.49, 0.64, 1.51]],
    tail: 2.13,
    fin: 1.68,
  },
  "Ki-43": {
    paint: 0x636844,
    wing: [
      [0, -2.47, 0.19, 0],
      [0.27, -2.21, 0.13, 0.04],
      [0.85, -1.53, -0.08, 0.45],
      [0.97, -1.23, -0.31, 0.53],
      [1, -0.93, -0.63, 0.55],
    ],
    y: -0.32,
    cabin: [-1.42, 0.54],
    motors: [[0, -4.39, 0.61, 1.43]],
    tail: 1.91,
    fin: 1.5,
  },
  D3A: {
    paint: 0x496356,
    wing: [
      [0, -2.7, 0.82, 0],
      [0.28, -2.52, 0.76, 0.13],
      [0.74, -1.91, 0.54, 0.5],
      [0.92, -1.42, 0.19, 0.65],
      [1, -0.91, -0.34, 0.69],
    ],
    y: -0.46,
    cabin: [-2.25, 1.22],
    motors: [[0, -5.01, 0.69, 1.58]],
    tail: 2.43,
    fin: 1.84,
  },
  G4M: {
    paint: 0x375347,
    wing: [
      [0, -4.05, 1.61, 0],
      [0.39, -3.24, 1.39, 0.27],
      [0.86, -2.37, 0.61, 0.74],
      [0.97, -1.86, 0.23, 0.85],
      [1, -1.38, -0.4, 0.88],
    ],
    y: 0.02,
    cabin: [-6.47, -3.1],
    motors: [
      [-4.65, -5.15, 0.79, 1.71],
      [4.65, -5.15, 0.79, 1.71],
    ],
    tail: 4.91,
    fin: 3.94,
  },
  E13A: {
    paint: 0x394d40,
    wing: [
      [0, -2.93, 0.67, 0],
      [0.23, -2.79, 0.53, 0.04],
      [0.86, -1.99, 0.18, 0.6],
      [0.98, -1.64, -0.22, 0.73],
      [1, -1.33, -0.58, 0.75],
    ],
    y: -0.4,
    cabin: [-2.3, 1.48],
    motors: [[0, -5.57, 0.71, 1.55]],
    tail: 2.39,
    fin: 1.91,
  },
};
export function warbird(name, l, b) {
  const g = new T.Group(),
    p = plans[name],
    metal = 0x374146,
    glass = 0x223843,
    dark = 0x1b2226,
    ivory = 0xd1cfb3;
  const multi = p.motors.length > 1,
    japan = ["G4M", "E13A", "A6M Zero", "Ki-43", "D3A"].includes(name);
  const w = multi ? l * 0.052 : name === "F4F" ? 0.69 : 0.59,
    h = multi ? l * 0.062 : name === "F4F" ? 0.81 : 0.68;
  const hull = [
    [-0.5, 0, multi ? 0.05 : 0.86, multi ? 0.08 : 0.82],
    [-0.46, 0, multi ? 0.63 : 0.97, multi ? 0.66 : 0.89],
    [-0.39, 0, 0.94, 0.95],
    [-0.29, 0, 1, 1],
    [-0.14, 0, 0.99, 1.03],
    [0.02, 0.02, 0.91, 0.96],
    [0.16, 0.11, 0.7, 0.77],
    [0.32, 0.24, 0.47, 0.49],
    [0.44, 0.31, 0.245, 0.29],
    [0.5, 0.34, 0.045, 0.09],
  ];
  loft(
    g,
    p.paint,
    hull.map(([a, y, r, t]) => [a * l, y * h, r * w, t * h]),
    40,
  );
  const [start, end] = p.cabin;
  const canopy = [
    [0, 0.84, 0.36, 0.16],
    [0.15, 1, 0.77, 0.39],
    [0.34, 1.03, 0.79, 0.47],
    [0.7, 1, 0.74, 0.46],
    [0.92, 0.94, 0.54, 0.28],
    [1, 0.86, 0.05, 0.1],
  ];
  loft(
    g,
    glass,
    canopy.map(([a, y, r, t]) => [
      start + a * (end - start),
      h * y,
      w * r,
      h * t,
    ]),
    32,
  );
  for (const [a, y, r, t] of canopy.slice(1, -1))
    tube(
      g,
      p.paint,
      Array.from({ length: 17 }, (_, i) =>
        V(
          w * r * Math.cos((i * Math.PI) / 16),
          h * (y + t * Math.sin((i * Math.PI) / 16)),
          start + a * (end - start),
        ),
      ),
      0.031,
    );
  for (const s of [-1, 1]) {
    const stations = p.wing.map(([u, front, back, rise]) => [
      (s * u * b) / 2,
      p.y + rise,
      front,
      back,
      (back - front) * 0.095,
    ]);
    airfoil(g, p.paint, stations);
    const at = (f) => {
      const i = p.wing.findIndex(([u]) => u >= f),
        a = p.wing[i - 1],
        z = p.wing[i];
      return a.map((v, j) =>
        T.MathUtils.lerp(v, z[j], (f - a[0]) / (z[0] - a[0])),
      );
    };
    const [, lead, rear, rise] = at(0.72),
      rad = Math.min(b * 0.052, (rear - lead) * 0.32);
    const y = p.y + rise + (rear - lead) * 0.068;
    part(
      g,
      new T.CircleGeometry(rad, 36),
      japan ? 0xac2523 : 0x203454,
      s * b * 0.36,
      y,
      (lead + rear) * 0.5,
    ).rotation.x = -Math.PI / 2;
    if (!japan)
      panel(
        g,
        ivory,
        Array.from({ length: 10 }, (_, i) => [
          s * b * 0.36 + rad * (i % 2 ? 0.4 : 0.95) * Math.sin(i * 0.62832),
          (lead + rear) * 0.5 -
            rad * (i % 2 ? 0.4 : 0.95) * Math.cos(i * 0.62832),
        ]),
        0.009,
      ).position.y = y + 0.004;
    for (let j = 1; j < 10; j++) {
      const [u, a, z, r] = at(j * 0.094);
      box(
        g,
        metal,
        u * b * 0.5 * s,
        p.y + r + (z - a) * 0.035,
        z - (z - a) * 0.11,
        0.016,
        0.018,
        (z - a) * 0.18,
      );
    }
    airfoil(g, p.paint, [
      [0, h * 0.32, l * 0.286, l * 0.49, h * 0.13],
      [s * p.tail * 0.79, h * 0.34, l * 0.355, l * 0.476, h * 0.074],
      [s * p.tail, h * 0.35, l * 0.392, l * 0.445, 0.015],
    ]);
    if (name === "PBY") {
      for (const z of [-2, 0.47])
        tube(
          g,
          metal,
          [V(s * w * 0.74, -0.59, z), V(s * 3, 1, z), V(s * 5, 2.37, z)],
          0.095,
        );
      ball(g, glass, s * w * 0.93, 0.44, 2.33, 0.72, 0.81, 1.02);
      box(g, metal, s * b * 0.44, 1.32, -1, 0.12, 2.25, 0.75);
      ball(g, p.paint, s * b * 0.44, 0.31, -1, 0.37, 0.39, 1.7);
    }
    if (name === "E13A") {
      for (const z of [-1.74, 0.08])
        tube(
          g,
          metal,
          [V(s * 0.27, 0, z), V(s * 0.99, -0.88, z), V(s * 1.62, -1.75, z)],
          0.078,
        );
      ball(g, p.paint, s * 1.62, -1.64, -1, 0.4, 0.47, 3.52);
    }
    if (name === "P-40")
      for (let j = 0; j < 6; j++)
        box(g, metal, s * 0.58, 0.15, -3.95 + j * 0.16, 0.17, 0.1, 0.09);
    if (name === "B-17" || name === "G4M")
      for (let i = 0; i < 7; i++)
        ball(
          g,
          glass,
          s * w * (0.94 - i * 0.047),
          0.23,
          -2.8 + i * 1.15,
          0.09,
          0.31,
          0.31,
        );
  }
  if (name === "PBY") {
    box(g, p.paint, 0, 1.55, -1.16, 1.28, 1.57, 2.6);
    ball(g, metal, 0, -0.88, -2.3, 0.95, 0.83, 7.14);
  }
  if (name === "P-40") ball(g, metal, 0, -0.48, -3.84, 0.52, 0.48, 0.94);
  if (name === "B-17" || name === "G4M") {
    ball(g, glass, 0, 0, -l * 0.464, w * 0.81, h * 0.76, l * 0.051);
    ball(g, glass, 0, h * 0.95, -l * 0.12, 0.66, 0.53, 0.7);
    ball(g, metal, 0, -h * 0.91, 0.17, 0.62, 0.66, 0.65);
  }
  const fin = panel(
    g,
    p.paint,
    [
      [0, l * (multi ? 0.13 : 0.27)],
      [p.fin * 0.28, l * 0.34],
      [p.fin * 0.93, l * 0.392],
      [p.fin, l * 0.42],
      [p.fin * 0.98, l * 0.46],
      [p.fin * 0.71, l * 0.48],
      [0, l * 0.5],
    ],
    0.12,
  );
  fin.rotation.z = Math.PI / 2;
  fin.position.set(0.06, h * 0.25, 0);
  const rotors = [];
  for (const [x, z, r, blade] of p.motors) {
    // Interpolate the local wing surface so the nacelle overlaps the spar.
    const u = (Math.abs(x) * 2) / b,
      i = Math.max(
        1,
        p.wing.findIndex((a) => a[0] >= u),
      ),
      a = p.wing[i - 1],
      d = p.wing[i];
    const y = multi
      ? p.y + T.MathUtils.lerp(a[3], d[3], (u - a[0]) / (d[0] - a[0]))
      : 0;
    const front =
      name === "P-40" ? metal : name === "A6M Zero" ? dark : p.paint;
    loft(
      g,
      front,
      [
        [z, y, r * 0.91, r * 0.91],
        [z + 0.1, y, r, r],
        [z + 0.76, y, r, r],
        [z + 1.22, y, r * 0.91, r * 0.92],
        [multi ? 1.12 : z + 1.7, y, r * 0.27, r * 0.31],
      ],
      36,
    ).position.x = x;
    const disk = (at, radius, depth, c) => {
      const m = part(
        g,
        new T.CylinderGeometry(radius, radius, depth, 32),
        c,
        x,
        y,
        at,
      );
      m.rotation.x = Math.PI / 2;
    };
    disk(z - 0.012, r * 0.88, 0.065, dark);
    for (let j = 0; j < 14; j++) {
      const angle = (j * Math.PI) / 7;
      box(
        g,
        metal,
        x + Math.cos(angle) * r * 0.57,
        y + Math.sin(angle) * r * 0.57,
        z - 0.058,
        r * 0.55,
        r * 0.16,
        0.06,
      ).rotation.z = angle;
    }
    disk(z - 0.15, 0.105, 0.38, metal);
    const rotor = new T.Group();
    rotor.position.set(x, y, z - 0.29);
    g.add(rotor);
    rotors.push(rotor);
    for (let j = 0; j < 3; j++) {
      const angle = (j * Math.PI * 2) / 3;
      const bladePart = ball(
        rotor,
        dark,
        Math.sin(angle) * blade * 0.5,
        Math.cos(angle) * blade * 0.5,
        0,
        0.098,
        blade * 0.5,
        0.047,
      );
      bladePart.rotation.z = -angle;
      box(
        rotor,
        0xf7bd45,
        Math.sin(angle) * blade * 0.927,
        Math.cos(angle) * blade * 0.927,
        0,
        0.125,
        0.088,
        0.045,
      ).rotation.z = -angle;
    }
    ball(rotor, japan ? 0x943626 : ivory, 0, 0, -0.05, 0.21, 0.21, 0.31);
    batch(rotor);
  }
  batch(g);
  g.userData.engines = p.motors.map(([x, z], i) =>
    V(x, rotors[i].position.y, z + 0.28),
  );
  g.userData.animate = (t) =>
    rotors.forEach((m, i) => (m.rotation.z = t * 35 + i * 0.8));
  g.userData.load = () => {};
  return g;
}
