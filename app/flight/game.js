import * as T from "three";
import { fleet, aircraft, V, part } from "./models.js";
import { world, maps } from "./world";
import { cockpit } from "./cockpit";
import "./style.css";
const { max, min, abs, sin, cos, PI } = Math;
const { clamp, damp } = T.MathUtils;
const names = Object.keys(fleet);
const forward = (q) => V(0, 0, -1).applyQuaternion(q);
const up = (q) => V(0, 1, 0).applyQuaternion(q);
function release(group) {
  group.traverse((m) => {
    m.geometry?.dispose();
    m.material?.map?.dispose();
    m.material?.dispose();
  });
}
export function launch(root) {
  root.innerHTML = `<div id="flight"><canvas id="gl"></canvas><canvas id="hud"></canvas>
<div class="top" hidden><button id="view">切换视角 V</button><button id="pause">暂停 P</button></div>
<div class="touch" hidden><div class="pad"><i></i></div><div class="weapons">
<button data-code="ShiftLeft">加速</button><button data-code="ControlLeft">减速</button>
<button data-code="KeyM">导弹</button><button data-code="Space">机炮</button></div></div>
<div class="brief"><section>
<div class="serial">01 &nbsp; / &nbsp; AIR INTERCEPT</div>
<h1>空域截击</h1>
<div class="guide" id="objective">拦截来袭编队，击落 3 架敌机。</div>
<div id="options">
<label for="plane">出击战机　/　AIRCRAFT</label><select id="plane">${names.map((n) => "<option>" + n + "</option>").join("")}</select>
<label for="map">作战空域　/　SECTOR</label><select id="map">${maps.map((n) => "<option>" + n + "</option>").join("")}</select>
</div>
<button class="primary" id="start">进入座舱　 →</button>
<div class="guide">W / S　压低 / 拉起　　A / D　左右滚转<br>Q / E　偏航　　　　Shift / Ctrl　增减油门<br>空格　机炮　　M　导弹　　V　视角　　P　暂停<br>鼠标按住拖动操纵，触屏建议横屏</div>
<div style="margin-top:12px;display:flex;gap:8px"><button id="back" hidden>返回机库</button><button id="classic">经典 2D 版</button></div>
</section></div></div>`;
  const $ = (s) => root.querySelector(s);
  const renderer = new T.WebGLRenderer({
    canvas: $("#gl"),
    antialias: true,
    powerPreference: "high-performance",
    logarithmicDepthBuffer: true,
  });
  const gl = renderer.getContext();
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const low =
    ext &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const camera = new T.PerspectiveCamera(65, 1, 0.06, 48000);
  const hud = $("#hud"),
    ctx = hud.getContext("2d");
  let w,
    h,
    scene,
    land,
    plane,
    p,
    pit,
    model,
    vintage,
    enemies = [],
    rounds = [],
    sparks = [],
    mode = "menu",
    first = true,
    clock = 0,
    elapsed = 0,
    last = performance.now(),
    anim,
    lock,
    track = 0,
    hits = 0,
    flash = 0,
    ammo,
    missiles,
    cool = 0,
    burst = 0,
    aimX = 0,
    aimY = 0,
    engine,
    volume,
    audio;
  const keys = new Set(),
    abort = new AbortController();
  const listen = (node, event, fn) =>
    node.addEventListener(event, fn, { signal: abort.signal });
  function resize() {
    w = hud.width = root.firstChild.clientWidth;
    h = hud.height = root.firstChild.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      min(1.5, devicePixelRatio, (low ? 540 : 1700) / max(w, h)),
    );
    renderer.setSize(w, h, false);
  }
  resize();
  listen(window, "resize", resize);
  function sound() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      engine = audio.createOscillator();
      engine.type = vintage ? "sawtooth" : "triangle";
      volume = audio.createGain();
      volume.gain.value = 0;
      engine.connect(volume).connect(audio.destination);
      engine.start();
    }
    audio.resume();
    volume.gain.value = 0.036;
  }
  function bang(strength) {
    if (!audio) return;
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 130;
    osc.frequency.exponentialRampToValueAtTime(22, audio.currentTime + 0.13);
    gain.gain.value = strength;
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.25);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.26);
  }
  function state(next, title) {
    mode = next;
    const flying = next === "fly";
    $(".brief").hidden = flying;
    $(".top").hidden = $(".touch").hidden = !flying;
    $("#options").hidden = next !== "menu";
    $("#back").hidden = next === "menu";
    $("h1").textContent = title || "空域截击";
    $("#objective").textContent =
      next === "menu"
        ? "拦截来袭编队，击落 3 架敌机。"
        : plane +
          "　 / 　击落 " +
          hits +
          " 架　 / 　" +
          Math.floor(elapsed) +
          " 秒";
    $("#start").textContent =
      next === "pause"
        ? "继续战斗　 →"
        : next === "over"
          ? "再次出击　 →"
          : "进入座舱　 →";
    clear();
    if (!flying && volume) volume.gain.value = 0;
    if (flying) {
      document.activeElement?.blur();
      sound();
    }
  }
  function select() {
    if (model) {
      scene.remove(model);
      release(model);
    }
    plane = $("#plane").value;
    model = aircraft(plane);
    scene.add(model);
    vintage = fleet[plane][7].includes("prop");
  }
  function map() {
    if (scene) {
      if (pit) {
        camera.remove(pit.g);
        release(pit.g);
        pit = null;
      }
      enemies = [];
      rounds = [];
      sparks = [];
      release(scene);
      model = null;
    }
    scene = new T.Scene();
    land = world(scene, $("#map").selectedIndex, low);
    select();
  }
  map();
  function start() {
    if (mode === "pause") {
      state("fly");
      return;
    }
    for (const item of [...enemies, ...rounds, ...sparks]) {
      scene.remove(item.obj);
      release(item.obj);
    }
    if (pit) {
      camera.remove(pit.g);
      release(pit.g);
    }
    pit = cockpit(vintage);
    camera.add(pit.g);
    scene.add(camera);
    enemies = [];
    rounds = [];
    sparks = [];
    hits = elapsed = track = cool = burst = flash = 0;
    first = true;
    const [, , , , , , , , speed, stall] = fleet[plane];
    p = {
      pos: V(
        0,
        max(1150, land.height(0, 3100) + 480, land.height(0, 2200) + 380),
        3100,
      ),
      q: new T.Quaternion(),
      speed: max(stall * 1.7, speed * 0.51),
      throttle: 0.64,
      load: 1,
      fuel: 1,
      hp: 100,
      roll: 0,
      pitch: 0,
      yaw: 0,
    };
    ammo = vintage ? 760 : 520;
    missiles = vintage || plane === "F-117" ? 0 : 4;
    for (let i = 0; i < 3; i++) {
      const name =
        names[
          (vintage ? 30 : 0) +
            ((names.indexOf(plane) + 12 + i * 3) % (vintage ? 10 : 30))
        ];
      const obj = aircraft(name);
      scene.add(obj);
      obj.position
        .copy(p.pos)
        .add(
          V(
            [0, -245, 320][i],
            [0, 75, -60][i],
            -[390, 700, 940][i] * (vintage ? 0.58 : 1),
          ),
        );
      enemies.push({
        obj,
        hp: 3,
        vel: V(0, 0, -p.speed * 0.83),
        id: i,
        next: 5 + i * 1.2,
      });
    }
    state("fly");
  }
  function clear() {
    keys.clear();
    aimX = aimY = 0;
    $(".pad i").style.transform = "";
  }
  function pause() {
    if (mode === "fly") state("pause", "战斗暂停");
    else if (mode === "pause") start();
  }
  function view() {
    if (mode === "fly") first = !first;
  }
  $("#start").onclick = start;
  $("#view").onclick = view;
  $("#pause").onclick = pause;
  $("#classic").onclick = () => {
    location.hash = "classic";
    location.reload();
  };
  $("#back").onclick = () => {
    state("menu");
    map();
  };
  $("#plane").onchange = select;
  $("#map").onchange = map;
  listen(window, "blur", () => {
    if (mode === "fly") pause();
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden && mode === "fly") pause();
  });
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.altKey) return;
    if (!e.repeat && ["KeyP", "Escape"].includes(e.code)) {
      pause();
      return;
    }
    if (mode !== "fly") return;
    e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && e.code === "KeyV") view();
  });
  listen(window, "keyup", (e) => keys.delete(e.code));
  for (const btn of root.querySelectorAll("[data-code]")) {
    btn.onpointerdown = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      keys.add(btn.dataset.code);
    };
    btn.onlostpointercapture = () => keys.delete(btn.dataset.code);
  }
  for (const pad of [hud, $(".pad")]) {
    let x, y;
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId);
      x = e.clientX;
      y = e.clientY;
    };
    pad.onpointermove = (e) => {
      if (!pad.hasPointerCapture(e.pointerId)) return;
      const r = pad === hud ? 110 : 43;
      aimX = clamp((e.clientX - x) / r, -1, 1);
      aimY = clamp((e.clientY - y) / r, -1, 1);
      $(".pad i").style.transform =
        "translate(" + aimX * 38 + "px," + aimY * 38 + "px)";
    };
    pad.onlostpointercapture = () => {
      aimX = aimY = 0;
      $(".pad i").style.transform = "";
    };
  }
  function shot(origin, vel, target = null, hostile = false) {
    const obj = part(
      scene,
      new T.BoxGeometry(
        target ? 0.45 : 0.18,
        target ? 0.45 : 0.18,
        target ? 8 : 5,
      ),
      new T.MeshBasicMaterial({ color: hostile ? 0xff5337 : 0xffe887 }),
    );
    obj.position.copy(origin);
    rounds.push({ obj, vel, target, hostile, ttl: target ? 6 : 2.6 });
  }
  function blast(pos) {
    bang(0.18);
    for (let j = 0; j < 16; j++) {
      const obj = part(
        scene,
        new T.IcosahedronGeometry(2 + Math.random() * 3, 1),
        new T.MeshBasicMaterial({
          color: j % 3 ? 0xff9923 : 0x3b3837,
          transparent: true,
        }),
      );
      obj.position.copy(pos);
      sparks.push({
        obj,
        vel: V()
          .randomDirection()
          .multiplyScalar(Math.random() * 40),
        ttl: 1,
      });
    }
  }
  const key = (k) => Number(keys.has(k));
  function step(dt) {
    elapsed += dt;
    flash = max(0, flash - dt);
    const [, , , , , , , , vmax, stall, rate] = fleet[plane];
    p.throttle = clamp(
      p.throttle + (key("ShiftLeft") - key("ControlLeft")) * dt * 0.44,
      0,
      1,
    );
    p.fuel = max(0, p.fuel - dt * (0.0005 + 0.0012 * p.throttle ** 2));
    const authority =
      clamp((p.speed / stall - 0.6) * 1.4, 0.08, 1) * (0.65 + p.hp * 0.0035);
    const roll = clamp(key("KeyA") - key("KeyD") - aimX, -1, 1);
    const pull = clamp(key("KeyS") - key("KeyW") + aimY, -1, 1);
    p.roll = damp(p.roll, roll * rate * authority, 4, dt);
    p.pitch = damp(
      p.pitch,
      pull * (pull > 0 ? (vintage ? 4 : 7) : 3) * authority,
      3.6,
      dt,
    );
    p.yaw = damp(
      p.yaw,
      (key("KeyQ") - key("KeyE")) * 0.26 * authority,
      3.4,
      dt,
    );
    p.q.multiply(
      new T.Quaternion().setFromEuler(new T.Euler(0, p.yaw * dt, p.roll * dt)),
    );
    const f = forward(p.q),
      lift = up(p.q);
    p.load = clamp(
      1 + p.pitch,
      -2.5,
      min(vintage ? 5 : 9, (p.speed / stall) ** 2),
    );
    const thrust =
      (vintage ? 7 : 29) * (p.fuel ? p.throttle : 0) * (0.6 + p.hp * 0.004);
    const drag =
      (vintage ? 6 : 27) * (p.speed / vmax) ** 2 + 1.7 + 0.17 * p.load ** 2;
    p.speed = max(23, p.speed + (thrust - drag - f.y * 9.81) * dt);
    const dir = f
      .clone()
      .multiplyScalar(p.speed)
      .addScaledVector(lift, p.load * 9.81 * dt);
    dir.y -= 9.81 * dt;
    dir.normalize();
    p.q.premultiply(new T.Quaternion().setFromUnitVectors(f, dir)).normalize();
    p.pos.addScaledVector(dir, p.speed * dt);
    if (engine) engine.frequency.value = 42 + p.throttle * 57;
    if (p.pos.y < max(0, land.height(p.pos.x, p.pos.z)) + 4)
      return state("over", "撞击地面");
    if (max(abs(p.pos.x), abs(p.pos.z)) > 18100 || p.pos.y > 11500)
      return state("over", "飞离战区");
    let best = 0.946,
      selected = null;
    for (const e of enemies) {
      const pos = e.obj.position,
        to = p.pos.clone().sub(pos),
        dist = to.length(),
        d = to.normalize(),
        alignment = -d.dot(dir);
      if (alignment > best && dist < 4000) {
        best = alignment;
        selected = e;
      }
      const t = elapsed + e.id * 8;
      const patrol = V(
        0.74 * sin(t * 0.132),
        0.14 * sin(t * 0.31),
        -cos(t * 0.132),
      );
      if (elapsed < 3 && e.id === 0) patrol.set(0, 0, -1);
      if (dist > 1350 || (elapsed > 8 && sin(t * 0.22) > 0.25)) patrol.copy(d);
      const terrain = land.height(pos.x + e.vel.x * 3, pos.z + e.vel.z * 3);
      if (pos.y < terrain + 240 || pos.y < 180) patrol.y = 0.85;
      const prev = e.vel.clone().normalize();
      e.vel.lerp(
        patrol.normalize().multiplyScalar(p.speed * 0.83),
        1 - Math.exp(-dt * 0.58),
      );
      pos.addScaledVector(e.vel, dt);
      pos.y = max(pos.y, land.height(pos.x, pos.z) + 45);
      e.obj.lookAt(pos.clone().sub(e.vel));
      e.obj.rotateZ(clamp(prev.cross(patrol).y * 1.8, -1, 1));
      e.obj.userData.animate(elapsed, e.vel.length());
      if (dist < 13) return state("over", "空中相撞");
      if (
        elapsed > e.next &&
        dist < 1450 &&
        e.vel.clone().normalize().dot(d) > 0.91
      ) {
        const lead = to
          .multiplyScalar(dist)
          .addScaledVector(dir, (p.speed * dist) / 840)
          .addScaledVector(V().randomDirection(), 11);
        shot(pos, lead.normalize().multiplyScalar(840), null, true);
        e.next = elapsed + 0.32;
      }
    }
    track = selected && lock === selected ? track + dt : 0;
    lock = selected;
    cool -= dt;
    burst -= dt;
    if (key("Space") && cool <= 0 && ammo > 0) {
      shot(
        p.pos,
        dir
          .clone()
          .multiplyScalar(p.speed + 860)
          .addScaledVector(V().randomDirection(), 2),
      );
      cool = 0.066;
      ammo--;
      bang(0.046);
    }
    if (key("KeyM") && lock && track > 0.85 && missiles && burst <= 0) {
      shot(p.pos, dir.clone().multiplyScalar(p.speed + 410), lock);
      missiles--;
      burst = 1.1;
      bang(0.1);
    }
    for (const b of rounds) {
      b.ttl -= dt;
      if (b.target && b.target.hp > 0) {
        const goal = b.target.obj.position.clone().sub(b.obj.position);
        goal.addScaledVector(b.target.vel, goal.length() / 1050);
        b.vel.lerp(
          goal.normalize().multiplyScalar(1080),
          1 - Math.exp(-dt * 4),
        );
      } else b.vel.y -= 9.81 * dt;
      const prev = b.obj.position.clone();
      b.obj.position.addScaledVector(b.vel, dt);
      b.obj.lookAt(prev);
      if (b.obj.position.y < land.height(b.obj.position.x, b.obj.position.z)) {
        b.ttl = 0;
        continue;
      }
      const segment = new T.Line3(prev, b.obj.position);
      const close = (pos, r) =>
        segment.closestPointToPoint(pos, true, V()).distanceTo(pos) < r;
      if (b.hostile && close(p.pos, 8)) {
        p.hp -= 17;
        flash = 0.26;
        b.ttl = 0;
        bang(0.12);
      }
      if (!b.hostile)
        for (const e of enemies) {
          if (e.hp <= 0 || !close(e.obj.position, b.target ? 21 : 10)) continue;
          e.hp -= b.target ? 4 : 1;
          b.ttl = 0;
          if (e.hp <= 0) {
            hits++;
            blast(e.obj.position);
            scene.remove(e.obj);
            release(e.obj);
          }
          break;
        }
    }
    enemies = enemies.filter((e) => e.hp > 0);
    for (const b of sparks) {
      b.ttl -= dt;
      b.obj.position.addScaledVector(b.vel, dt);
      b.obj.material.opacity = max(0, b.ttl);
      b.obj.scale.setScalar(2 - b.ttl);
    }
    const alive = (b) => {
      if (b.ttl > 0) return true;
      scene.remove(b.obj);
      release(b.obj);
      return false;
    };
    rounds = rounds.filter(alive);
    sparks = sparks.filter(alive);
    if (p.hp <= 0) state("over", "战机损毁");
    else if (!enemies.length && sparks.length === 0) state("over", "截击成功");
    else if (!ammo && !missiles && !rounds.length && enemies.length)
      state("over", "弹药耗尽");
  }
  function overlay() {
    const c = ctx,
      green = "#98ffce",
      cx = w * 0.5,
      cy = h * 0.5;
    c.save();
    c.font = "bold " + clamp(w * 0.012, 12, 18) + "px monospace";
    c.shadowColor = "#092b28";
    c.shadowBlur = 4;
    c.lineWidth = 1.5;
    function text(str, x, y, color = green) {
      c.fillStyle = color;
      c.fillText(str, x, y);
    }
    function line(x, y, X, Y, color = green) {
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    }
    function ring(x, y, r, color = green) {
      c.strokeStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, PI * 2);
      c.stroke();
    }
    const f = forward(p.q),
      pitch = Math.asin(f.y),
      yaw = Math.atan2(f.x, -f.z),
      right = V(1, 0, 0).applyQuaternion(p.q);
    const sight = p.pos.clone().addScaledVector(f, 800).project(camera);
    const sy = cy * (1 - sight.y);
    c.textAlign = "left";
    text(plane + "   " + hits + " / 3", 18, 28, "#fff");
    text(
      "HP " + max(0, p.hp) + "   THR " + Math.round(p.throttle * 100) + "%",
      18,
      50,
    );
    text("GUN " + ammo + "   MSL " + missiles, 18, 72);
    text(first ? "座舱" : "追尾", 18, 94, "#fff");
    c.textAlign = "center";
    if (w > 590) {
      for (let i = -4; i <= 4; i++) {
        const deg = Math.round((yaw * 180) / PI / 5) * 5 + i * 5,
          x = cx + (deg - (yaw * 180) / PI) * 5;
        line(x, 30, x, 36);
        if (deg % 10 === 0)
          text(String((deg + 360) % 360).padStart(3, "0"), x, 23);
      }
      text("▼", cx, 50);
    }
    c.save();
    c.translate(cx, sy);
    c.rotate(-Math.atan2(right.y, up(p.q).y));
    for (let i = -90; i <= 90; i += 5) {
      const diff = pitch - (i * PI) / 180;
      if (abs(diff) > 0.24) continue;
      const y = (Math.tan(diff) * cy) / Math.tan((camera.fov * PI) / 360);
      for (const s of [-1, 1]) {
        line(s * 40, y, s * (i === 0 ? 108 : 76), y);
        line(s * 76, y, s * 76, y + Math.sign(i) * 5);
      }
      text(i, 92, y + 4);
    }
    c.restore();
    ring(cx, sy, 14);
    ring(cx, sy, 2);
    line(cx - 25, sy, cx - 9, sy);
    line(cx + 9, sy, cx + 25, sy);
    const gap = min(w * 0.336, 264);
    text(Math.round(p.speed * 3.6) + " km/h", cx - gap, sy - 25);
    text(p.load.toFixed(1) + " G", cx - gap, sy + 2);
    text(Math.round(p.pos.y) + " m", cx + gap, sy - 25);
    text(
      "AGL " + Math.round(p.pos.y - max(0, land.height(p.pos.x, p.pos.z))),
      cx + gap,
      sy + 2,
    );
    for (const e of enemies) {
      const delta = e.obj.position.clone().sub(camera.position),
        dist = delta.length(),
        local = delta.applyQuaternion(camera.quaternion.clone().invert());
      const v = e.obj.position.clone().project(camera),
        x = cx * (1 + v.x),
        y = cy * (1 - v.y);
      const locked = lock === e && track > 0.85 && missiles > 0,
        color = locked ? "#ffca64" : "#ff6954";
      if (local.z < 0 && x > 28 && x < w - 28 && y > 28 && y < h - 28) {
        c.strokeStyle = color;
        c.strokeRect(x - 15, y - 15, 30, 30);
        text(Math.round(dist) + " m", x, y - 23, color);
        if (locked) {
          ring(x, y, 23, color);
          text("LOCK", x, y + 40, color);
        }
        if (dist < 1500) {
          const t = dist / (p.speed + 860),
            lead = e.obj.position.clone().addScaledVector(e.vel, t);
          lead.y += 4.905 * t * t;
          lead.project(camera);
          ring(cx * (1 + lead.x), cy * (1 - lead.y), 5, "#fff");
        }
      } else {
        const a = Math.atan2(-local.y, local.x);
        c.save();
        c.translate(cx + cos(a) * w * 0.39, cy + sin(a) * h * 0.34);
        c.rotate(a);
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(11, 0);
        c.lineTo(-6, -6);
        c.lineTo(-6, 6);
        c.fill();
        c.restore();
      }
    }
    if (!vintage && w > 840 && h > 500) {
      const x = w - 92,
        y = h - 98,
        r = 67;
      c.fillStyle = "#071918bc";
      c.beginPath();
      c.arc(x, y, r, 0, PI * 2);
      c.fill();
      ring(x, y, r);
      ring(x, y, r / 2, "#7bb098");
      line(x - r, y, x + r, y, "#7bb098");
      line(x, y - r, x, y + r, "#7bb098");
      text("▲", x, y + 5);
      for (const e of enemies) {
        const d = e.obj.position
          .clone()
          .sub(p.pos)
          .applyQuaternion(p.q.clone().invert());
        const scale = r / max(3000, Math.hypot(d.x, d.z));
        c.fillStyle = e === lock ? "#ffd053" : "#ff7561";
        c.fillRect(x + d.x * scale - 3, y + d.z * scale - 3, 6, 6);
      }
      text("3 km", x, y + r + 20);
    }
    const warning =
      p.speed < fleet[plane][9]
        ? "失速 · 压低机头"
        : p.pos.y - max(0, land.height(p.pos.x, p.pos.z)) < 130
          ? "拉起！"
          : max(abs(p.pos.x), abs(p.pos.z)) > 15400
            ? "接近边界 · 请返航"
            : elapsed < 5
              ? "瞄准白圈按空格开火　 / 　V 切换视角"
              : "";
    if (warning) text(warning, cx, h * 0.18, "#fff3a8");
    if (flash) {
      c.fillStyle = "rgba(255,40,0," + flash + ")";
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }
  function frame(now) {
    let dt = min(0.12, (now - last) / 1000);
    last = now;
    clock += dt;
    if (mode === "fly")
      while (dt > 0 && mode === "fly") {
        const s = min(dt, 1 / 90);
        step(s);
        dt -= s;
      }
    ctx.clearRect(0, 0, w, h);
    const l = fleet[plane][0],
      span = fleet[plane][1];
    if (mode === "menu") {
      const portrait = w / h < 0.8,
        size = max(l, span);
      model.visible = true;
      model.position.set(0, 1020, 2120);
      model.rotation.set(0.07, 0.14, -0.14 + sin(clock * 0.37) * 0.07);
      model.userData.animate(clock, 195);
      camera.position
        .copy(model.position)
        .addScaledVector(
          V(1.02 + sin(clock * 0.18) * 0.23, 0.51, -0.94),
          size * (portrait ? 1.54 : 0.79),
        );
      camera.lookAt(model.position);
      camera.rotateY(portrait ? 0 : 0.355);
      camera.rotateX(portrait ? -0.265 : 0);
    } else {
      model.position.copy(p.pos);
      model.quaternion.copy(p.q);
      model.visible = !first;
      model.userData.animate(elapsed, p.speed);
      camera.quaternion.copy(p.q);
      camera.position.copy(p.pos);
      pit.g.visible = first;
      if (first) pit.update(p);
      else {
        camera.position
          .addScaledVector(forward(p.q), -max(l * 1.42, span * 1.55))
          .addScaledVector(up(p.q), l * 0.52);
        camera.rotateX(-0.105);
      }
    }
    land.sky.position.copy(camera.position);
    renderer.render(scene, camera);
    if (mode === "fly") overlay();
    anim = requestAnimationFrame(frame);
  }
  anim = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(anim);
    abort.abort();
    release(scene);
    renderer.dispose();
    audio?.close();
    root.replaceChildren();
  };
}
