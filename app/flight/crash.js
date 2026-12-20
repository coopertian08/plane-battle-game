import * as T from "three";
import { fallStep } from "./damage.js";

// Compress long descents in the middle of the shot. Slow the last few
// metres down so a low-altitude loss still has a visible approach.
export function descend(f, dt, land, player) {
  const pos = f.obj.position;
  const gap = pos.y - land.height(pos.x, pos.z) - 2;
  const speed = Math.max(20, -f.velocity.y);
  const rate =
    gap < speed * 0.32
      ? Math.max(0.08, (gap / speed) * 1.8)
      : 1 +
        Math.min(1, f.time * (player ? 0.42 : 0.85)) *
          Math.max(0, (pos.y - 110) / (player ? 530 : 245));
  // At extreme altitude compress only the vertical travel, keeping angular
  // integration stable and the chase camera level.
  if (rate > 4) pos.y -= (rate - 4) * dt * Math.max(0, -f.velocity.y);
  return fallStep(f, dt * Math.min(rate, 4), land.height);
}
export function touchDown(f, land) {
  const pos = f.obj.position;
  const y = land.height(pos.x, pos.z);
  f.water = land.sea && y === 0;
  f.impact = 0;
  f.anchor = pos.clone().setY(y);
  pos.y = y + (f.water ? 1 : 2);
  f.entry = f.velocity.clone().clampLength(0, 350);
  f.obj.visible = f.water;
}
export function afterImpact(f, dt) {
  f.impact += dt;
  if (f.water) {
    const t = f.impact;
    // Fast initial drag, then the airframe settles below the opaque water plane.
    const distance = (1 - Math.exp(-4 * t)) / 10;
    f.obj.position.copy(f.anchor).addScaledVector(f.entry, distance);
    f.obj.position.y =
      1 - Math.abs(f.entry.y) * distance * 0.42 - 3.6 * t - 1.9 * t * t;
    f.obj.rotateX(-dt * 0.36 * Math.exp(-t));
    f.obj.rotateZ(f.sign * 0.44 * dt);
  }
  return f.impact > (f.water ? 2.85 : 2.55);
}

// Keep only the final fraction of a second for a third-person replay when
// a pilot flies directly into terrain from the cockpit.
export function approachRecorder() {
  const frames = [];
  let cursor = 0;
  return {
    record(pos, q, time, force = false) {
      if (!force && frames.length && time - frames.at(-1).time < 1 / 40) return;
      const frame =
        frames.length >= 30
          ? frames.shift()
          : { pos: new T.Vector3(), q: new T.Quaternion() };
      frame.pos.copy(pos);
      frame.q.copy(q);
      frame.time = time;
      frames.push(frame);
    },
    play(obj, dt) {
      if (frames.length < 2) return false;
      cursor += dt * 0.47;
      const t = frames[0].time + cursor;
      const i = frames.findIndex((frame) => frame.time > t);
      if (i < 1) {
        obj.position.copy(frames.at(-1).pos);
        obj.quaternion.copy(frames.at(-1).q);
        return false;
      }
      const a = frames[i - 1],
        b = frames[i],
        u = (t - a.time) / (b.time - a.time);
      obj.position.lerpVectors(a.pos, b.pos, u);
      obj.quaternion.slerpQuaternions(a.q, b.q, u);
      return true;
    },
  };
}

function foamMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  for (let i = 0; i < 8800; i++) {
    const a = Math.random() * Math.PI * 2;
    const r =
      105 +
      3 * Math.sin(9 * a) +
      2 * Math.cos(22 * a) +
      9 * Math.random() -
      20 * Math.random() ** 3;
    c.fillStyle = "rgba(223,255,255," + Math.random() * 0.48 + ")";
    c.fillRect(
      128 + Math.sin(a) * r,
      128 + Math.cos(a) * r,
      1 + Math.random() * 3,
      1 + Math.random() * 3,
    );
  }
  return new T.CanvasTexture(canvas);
}
function cloudMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  for (let i = 0; i < 100; i++) {
    const a = i * 2.4,
      r = 37 * Math.sqrt(i / 100),
      x = 64 + r * Math.cos(a),
      y = 64 + r * Math.sin(a);
    const g = c.createRadialGradient(x, y, 0, x, y, 11 + 15 * Math.random());
    g.addColorStop(0, "#ffffffaa");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  return new T.CanvasTexture(canvas);
}
export function plume(f) {
  const obj = new T.Group(),
    water = f.water,
    map = cloudMap(),
    particles = [];
  obj.position.copy(f.anchor);
  const size = T.MathUtils.clamp(f.entry.length() / 210, 0.62, 1.3);
  const drift = f.entry.clone().setY(0).multiplyScalar(0.065);
  const rand = Math.random;
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4,
      hot = !water && i < 19;
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        rotation: a,
        blending: hot ? T.AdditiveBlending : T.NormalBlending,
      }),
    );
    const v = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(
      (2 + rand() * 14) * size,
    );
    v.y =
      (water ? 10 + rand() * 28 : hot ? 3 + rand() * 11 : 6 + rand() * 9) *
      size;
    const delay = hot ? rand() * 0.12 : water ? rand() * 0.1 : rand() * 0.46;
    const duration = hot
      ? 0.38 + rand() * 0.6
      : water
        ? 0.64 + rand() * 0.92
        : 1.6 + rand() * 0.9;
    const scale = (water ? 5 + rand() * 7 : 11 + rand() * 16) * size;
    sprite.visible = false;
    obj.add(sprite);
    particles.push((t) => {
      const age = t - delay,
        u = age / duration;
      sprite.visible = u >= 0 && u < 1;
      if (!sprite.visible) return;
      const d = (1 - Math.exp(-2 * age)) * 0.65;
      sprite.position
        .copy(v)
        .multiplyScalar(d * 1.55)
        .addScaledVector(drift, d * (water ? (i % 5) * 0.72 : 1));
      sprite.position.y = water
        ? Math.max(0.1, v.y * age - 23 * age * age)
        : 1 + v.y * age;
      sprite.material.rotation = a + age * (i % 2 ? 1 : -1) * 0.53;
      sprite.scale.setScalar(scale * (0.16 + Math.sqrt(u)));
      if (water) sprite.scale.y *= 1.7 - u;
      sprite.material.opacity =
        Math.min(1, age * 22) *
        (1 - u ** 1.6) *
        (water ? 0.54 : hot ? 0.56 : 1);
      if (water) sprite.material.color.setHex(i % 3 ? 0xe8fcff : 0xadd8eb);
      else if (hot)
        sprite.material.color.setRGB(
          1,
          0.59 * (1 - u) ** 4,
          0.32 * (1 - u) ** 7,
        );
      else
        sprite.material.color.setRGB(
          0.045 + 0.13 * u,
          0.034 + 0.12 * u,
          0.03 + 0.11 * u,
        );
    });
  }
  if (water) {
    const foam = foamMap();
    for (let i = 0; i < 4; i++) {
      const ring = new T.Mesh(
        new T.PlaneGeometry(2.4, 2.4),
        new T.MeshBasicMaterial({
          map: foam,
          transparent: true,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = i * 2.1;
      ring.position
        .copy(drift)
        .multiplyScalar(i * 0.42)
        .setY(0.15 + i * 0.03);
      obj.add(ring);
      particles.push((t) => {
        const age = Math.max(0, t - i * 0.22);
        ring.scale.setScalar((1 - Math.exp(-age * 0.95)) * (37 - 3 * i) * size);
        ring.material.opacity = 0.8 * Math.max(0, 1 - age / 2.1);
      });
    }
  }
  const n = water ? 210 : 95;
  const bits = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial(),
    n,
  );
  bits.frustumCulled = false;
  obj.add(bits);
  const dummy = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = (5 + rand() * 27) * size;
    const v = new T.Vector3(
      Math.cos(a) * r,
      (7 + rand() * 32) * size,
      Math.sin(a) * r,
    );
    const width = water
      ? 0.05 + rand() * 0.12
      : i % 4
        ? 0.075
        : 0.25 + rand() * 0.65;
    bits.setColorAt(
      i,
      new T.Color(water ? 0xe3fcff : i % 4 ? 0xffb134 : 0x302b28),
    );
    particles.push((t) => {
      dummy.position
        .copy(v)
        .multiplyScalar(t)
        .addScaledVector(drift, 1 - Math.exp(-3 * t));
      dummy.position.y += 0.4 - 19 * t * t;
      dummy.scale.set(width, width, width * (water ? 5 : i % 4 ? 10 : 2));
      if (dummy.position.y < 0) dummy.scale.setScalar(0);
      if (water || i % 4)
        dummy.lookAt(
          dummy.position.x + v.x,
          dummy.position.y + v.y - 38 * t,
          dummy.position.z + v.z,
        );
      else dummy.rotation.set(t * 7, a + t * 5, t * 6);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    });
  }
  let age = 0;
  return {
    obj,
    ttl: 2.85,
    update(dt) {
      age += dt;
      for (const fn of particles) fn(age);
      bits.instanceMatrix.needsUpdate = true;
    },
  };
}

export function impactSound(audio, master, water) {
  if (!audio) return;
  const duration = water ? 1.85 : 2.3;
  const buf = audio.createBuffer(
    1,
    Math.floor(duration * audio.sampleRate),
    audio.sampleRate,
  );
  const samples = buf.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    gain = audio.createGain(),
    now = audio.currentTime;
  src.buffer = buf;
  filter.type = water ? "bandpass" : "lowpass";
  filter.frequency.setValueAtTime(water ? 3700 : 1600, now);
  filter.frequency.exponentialRampToValueAtTime(
    water ? 460 : 85,
    now + (water ? 1.48 : 0.48),
  );
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(
    water ? 0.42 : 0.95,
    now + (water ? 0.09 : 0.012),
  );
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter).connect(gain).connect(master);
  src.start();
}
