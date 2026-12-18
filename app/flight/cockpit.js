import * as T from "three";
import { V, box, tube, part, batch } from "./models.js";
export function cockpit(vintage) {
  const g = new T.Group(),
    black = 0x11181c,
    edge = 0x384043;
  for (const s of [-1, 1]) {
    const pts = [
      V(s * 0.84, -0.44, -0.68),
      V(s * 0.69, -0.18, -1),
      V(s * 0.59, 0.24, -1.09),
      V(s * 0.45, 0.53, -1.04),
      V(s * 0.24, 0.66, -0.96),
      V(0, 0.69, -0.96),
    ];
    tube(g, black, pts, 0.038);
    tube(
      g,
      edge,
      pts.map((p) => p.clone().add(V(-s * 0.024, 0, 0.024))),
      0.009,
    );
    tube(
      g,
      black,
      [
        V(s * 0.23, -0.39, -1.15),
        V(s * 0.55, -0.3, -0.95),
        V(s * 0.86, -0.3, -0.52),
      ],
      0.073,
    );
    tube(
      g,
      edge,
      [
        V(s * 0.32, -0.37, -1.15),
        V(s * 0.55, -0.26, -0.95),
        V(s * 0.86, -0.26, -0.52),
      ],
      0.012,
    );
    for (let i = 0; i < 7; i++)
      box(
        g,
        edge,
        s * (0.63 + 0.045 * i),
        -0.295,
        -0.88 + 0.047 * i,
        0.021,
        0.014,
        0.024,
      );
    box(g, black, s * 0.4, -0.51, -0.96, 0.49, 0.26, 0.24).rotation.z =
      -s * 0.16;
    box(g, edge, s * 0.19, -0.215, -0.96, 0.023, 0.146, 0.028).rotation.z =
      s * 0.19;
  }
  box(g, black, 0, -0.473, -0.925, 0.77, 0.46, 0.24);
  box(g, edge, 0, -0.252, -0.929, 0.76, 0.024, 0.255);
  box(g, black, 0, -0.218, -0.94, 0.43, 0.065, 0.23);
  for (const s of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([
      V(s * 0.69, -0.18, -1),
      V(s * 0.59, 0.24, -1.09),
      V(s * 0.45, 0.53, -1.04),
    ]);
    for (let i = 0; i < 9; i++) {
      const q = curve.getPoint(i / 9);
      part(
        g,
        new T.CylinderGeometry(0.008, 0.008, 0.006, 6),
        0x768186,
        q.x,
        q.y,
        q.z + 0.037,
      ).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 6; i++)
      box(g, edge, s * (0.236 + i * 0.02), -0.235, -0.91, 0.01, 0.012, 0.15);
  }
  batch(g);
  const glass = part(
    g,
    new T.PlaneGeometry(0.38, 0.35),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0x51ffd4,
      opacity: 0.065,
    }),
    0,
    -0.015,
    -0.96,
  );
  glass.rotation.x = -0.18;
  const screen = document.createElement("canvas");
  screen.width = 1300;
  screen.height = 360;
  const ctx = screen.getContext("2d"),
    tex = new T.CanvasTexture(screen);
  tex.colorSpace = T.SRGBColorSpace;
  part(
    g,
    new T.PlaneGeometry(1.04, 0.288),
    new T.MeshBasicMaterial({ map: tex }),
    0,
    -0.4,
    -0.79,
  );
  function update(p) {
    const c = ctx;
    c.fillStyle = "#11181c";
    c.fillRect(0, 0, 1300, 360);
    c.textAlign = "center";
    c.font = "bold 16px monospace";
    for (let j = 0; j < 4; j++) {
      const x = [65, 315, 815, 1065][j];
      c.fillStyle = "#05090b";
      c.fillRect(x, 12, 170, 34);
      c.fillStyle = [
        p.hp < 50 ? "#ff6239" : "#70daae",
        p.fuel < 0.2 ? "#ff6239" : "#70daae",
        "#ffa747",
        "#70daae",
      ][j];
      c.fillText(
        [p.hp < 50 ? "DMG" : "SYS OK", "FUEL", "MASTER ARM", "NAV"][j],
        x + 85,
        35,
      );
    }
    for (let i = 0; i <= 5; i++)
      for (const y of [28, 284]) {
        const x = 25 + i * 250;
        c.fillStyle = "#718088";
        c.beginPath();
        c.arc(x, y, 8, 0, 7);
        c.fill();
        c.fillStyle = "#05090b";
        c.fillRect(x - 6, y - 1, 12, 3);
      }
    [p.speed * 3.6, p.pos.y, p.throttle * 100, p.load, p.fuel * 100].forEach(
      (v, i) => {
        c.save();
        c.translate(150 + 250 * i, i === 2 ? 123 : 172);
        const tint = vintage ? "#ffe3a2" : "#86f9d8";
        c.strokeStyle = "#46535b";
        c.lineWidth = 8;
        c.beginPath();
        c.arc(0, 0, 112, 0, 7);
        c.stroke();
        c.fillStyle = "#040b10";
        c.fill();
        for (let j = 0; j < 48; j++) {
          c.rotate(Math.PI / 24);
          c.fillStyle = j % 4 ? "#677981" : "#fff";
          c.fillRect(-2, 86, 4, j % 4 ? 8 : 16);
        }
        c.save();
        c.rotate(-2.45 + (4.9 * v) / [2400, 6000, 100, 10, 100][i]);
        c.fillStyle = "#ff9e51";
        c.fillRect(-4, -96, 8, 48);
        c.restore();
        c.fillStyle = tint;
        c.font = "bold 38px monospace";
        c.fillText(v.toFixed(i === 3 ? 1 : 0), 0, 15);
        c.font = "bold 20px monospace";
        c.fillText(["KM/H", "ALT M", "THR %", "G LOAD", "FUEL"][i], 0, 48);
        c.restore();
      },
    );
    tex.needsUpdate = true;
  }
  return { g, update };
}
