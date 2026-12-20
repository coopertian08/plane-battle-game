import { CanvasTexture, Sprite, SpriteMaterial, Group } from "three";

// World-space puffs stay behind as the damaged part moves. Reuse the oldest
// sprite when several aircraft are trailing smoke at the same time.
export function smokeTrail(scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const c = canvas.getContext("2d");
  for (let i = 0; i < 42; i++) {
    const x = 48 + Math.sin(i * 8.3) * 18,
      y = 48 + Math.cos(i * 2.1) * 19;
    const haze = c.createRadialGradient(
      x,
      y,
      0,
      x,
      y,
      19 + 8 * Math.sin(i * 4),
    );
    haze.addColorStop(0, "#ffffff5c");
    haze.addColorStop(1, "#ffffff00");
    c.fillStyle = haze;
    c.fillRect(0, 0, 96, 96);
  }
  const map = new CanvasTexture(canvas),
    group = new Group(),
    pool = [];
  scene.add(group);
  let cursor = 0;
  function emit(obj, damage, now, severe = false) {
    for (const site of damage.sites.values()) {
      if (site.next > now) continue;
      const dark = severe || site.severity >= 1;
      site.next = now + (dark ? 0.016 : 0.031);
      let puff = pool[cursor];
      if (!puff) {
        puff = new Sprite(
          new SpriteMaterial({ map, transparent: true, depthWrite: false }),
        );
        pool.push(puff);
        group.add(puff);
      }
      cursor = (cursor + 1) % 144;
      puff.visible = true;
      puff.position
        .copy(site.local)
        .applyQuaternion(obj.quaternion)
        .add(obj.position);
      puff.material.color.setHex(dark ? 0x1a1817 : 0xaeb3b4);
      puff.material.rotation = Math.random() * 6.28;
      puff.userData = { age: 0, dark };
    }
  }
  function step(dt) {
    for (const puff of pool) {
      if (!puff.visible) continue;
      const data = puff.userData;
      data.age += dt;
      const a = data.age / (data.dark ? 1.54 : 1.05);
      if (a >= 1) {
        puff.visible = false;
        continue;
      }
      puff.position.y += dt * (3 + 5 * a);
      puff.scale.setScalar(
        (data.dark ? 5 : 2.5) + Math.sqrt(a) * (data.dark ? 17 : 10),
      );
      puff.material.opacity = (data.dark ? 0.94 : 0.53) * (1 - a) ** 1.45;
    }
  }
  return {
    emit,
    step,
    clear() {
      for (const p of pool) p.visible = false;
    },
  };
}
