import {
  modes,
  gates,
  hangars,
  missions,
  inventory,
  loadProgress,
  finish,
  saveKey,
} from "./campaign.js";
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
<div class="serial">FLIGHT OPS　 /　03</div>
<h1>空域截击</h1>
<div class="guide" id="objective"></div>
<div id="options">
<div id="modes"></div>
<label for="stage" id="stageTitle">作战关卡</label><select id="stage"></select>
<label for="plane" id="fleetTitle">出击战机</label><select id="plane"></select>
<label for="map" id="mapTitle">作战空域</label><select id="map">${maps.map((n) => "<option>" + n + "</option>").join("")}</select>
<div id="mission"></div></div>
<div id="reward"></div>
<button class="primary" id="start">进入座舱　 →</button>
<div class="guide">左键 / 空格　机炮　　右键拖动　操纵　　M　导弹<br>R　切换目标　　V　视角　　P　暂停
<div id="help">W / S　俯仰　　A / D　滚转　　Q / E　偏航<br>Shift / Ctrl　增减油门　　触屏请使用摇杆</div></div>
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
  function record() {
    progress = finish(progress, campaign, stage, hits);
    try {
      const stored = loadProgress(localStorage.getItem(saveKey));
      progress = progress.map((n, i) => max(n, stored[i]));
      localStorage.setItem(saveKey, JSON.stringify(progress));
      saved = true;
    } catch {
      saved = false;
    }
  }
  function state(next, title) {
    mode = next;
    $("#reward").textContent =
      next === "over" && campaign === 1
        ? "最高纪录　" + progress[1] + " 架"
        : "";
    $(".serial").textContent =
      next === "menu"
        ? "FLIGHT OPS　 /　03"
        : modes[campaign] +
          (campaign === 1 ? "" : "　 /　第 " + (stage + 1) + " 关");
    const flying = next === "fly";
    $(".brief").hidden = flying;
    $(".top").hidden = $(".touch").hidden = !flying;
    $("#options").hidden = next !== "menu";
    $("#back").hidden = next === "menu";
    $("h1").textContent = title || "空域截击";
    $("#objective").textContent =
      next === "menu"
        ? ""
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
    land.index = $("#map").selectedIndex;
    select();
  }
  let progress = loadProgress(null),
    saved = true;
  try {
    progress = loadProgress(localStorage.getItem(saveKey));
  } catch {
    saved = false;
  }
  let campaign = 0,
    stage = 0,
    mission,
    wave,
    waveStart,
    won = false,
    preferred = null,
    mouseFire = false,
    tap = false;
  const chosen = ["歼-8", "歼-8", "P-40", "A6M Zero"];
  function configure(m, level) {
    if (progress[0] < gates[m]) return;
    campaign = m;
    const list = missions(m);
    stage = Math.min(level ?? progress[m], progress[m], list.length - 1);
    mission = list[stage];
    $("#modes").innerHTML = modes
      .map((label, i) => {
        const blocked = progress[0] < gates[i];
        const sub = blocked
          ? "通关第 " + gates[i] + " 关解锁"
          : i === 1
            ? "最高击落 " + progress[i] + " 架"
            : progress[i] + " / " + missions(i).length + " 已完成";
        return (
          '<button data-mode="' +
          i +
          '" aria-pressed="' +
          (i === m) +
          '" ' +
          (blocked ? "disabled" : "") +
          ">" +
          label +
          "<small>" +
          sub +
          "</small></button>"
        );
      })
      .join("");
    $("#stage").hidden = $("#stageTitle").hidden = m === 1;
    $("#map").hidden = $("#mapTitle").hidden = m !== 1;
    $("#stage").innerHTML = list
      .map(
        (a, i) =>
          "<option " +
          (progress[m] < i ? "disabled" : "") +
          ">第 " +
          (i + 1) +
          " 关 · " +
          a.title +
          (progress[m] < i ? "　未解锁" : i < progress[m] ? "　✓" : "") +
          "</option>",
      )
      .join("");
    $("#stage").selectedIndex = stage;
    if (m !== 1) $("#map").selectedIndex = mission.map;
    const roster = inventory(m, progress);
    $("#fleetTitle").textContent =
      "出击战机　" +
      roster.filter((a) => a.open).length +
      " / " +
      roster.length;
    $("#plane").innerHTML = roster
      .map(
        (a) =>
          '<option value="' +
          a.name +
          '" ' +
          (a.open ? "" : "disabled") +
          ">" +
          a.name +
          (a.open ? "" : "　·　通关第 " + a.requires + " 关解锁") +
          "</option>",
      )
      .join("");
    $("#plane").value = chosen[m];
    $("#mission").textContent =
      m === 1
        ? "连续迎战来袭编队，每波结束补充弹药。"
        : maps[mission.map] +
          "　/　" +
          ["尾追截击", "双翼夹击", "高空编队"][mission.type] +
          "　/　" +
          mission.waves +
          " 波 · 共 " +
          mission.goal +
          " 架";
    $("#reward").textContent = !saved
      ? "无法写入存档，进度仅本次有效"
      : m === 1
        ? "挑战最高击落纪录"
        : stage < progress[m]
          ? "本关已完成，可重复挑战"
          : mission.reward
            ? "首通解锁　" + mission.reward
            : "完成最终章";
    if (land && land.index === $("#map").selectedIndex) select();
    else map();
  }
  $("#modes").onclick = (e) => {
    const b = e.target.closest("button");
    if (b && !b.disabled) configure(Number(b.dataset.mode));
  };
  $("#stage").onchange = () => configure(campaign, $("#stage").selectedIndex);
  configure(0);
  function settle() {
    won = true;
    const old = progress[campaign];
    record();
    const unlock = progress[campaign] > old && mission.reward;
    state("over", "任务完成");
    const notice =
      campaign === 0 && stage === 4
        ? " · 无尽模式开放"
        : campaign === 0 && stage === 9
          ? " · 美日剧情开放"
          : "";
    $("#reward").textContent =
      (unlock ? "已解锁　" + unlock + notice : "关卡完成") +
      (saved ? "" : "　存档不可用");
    if (unlock) chosen[campaign] = unlock;
    $("#start").textContent =
      stage + 1 < missions(campaign).length ? "下一关　 →" : "返回机库";
  }
  function start() {
    if (mode === "over" && won) {
      if (stage + 1 >= missions(campaign).length) {
        $("#back").click();
        return;
      }
      configure(campaign, stage + 1);
    }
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
    wave = 0;
    won = false;
    lock = null;
    spawn();
    state("fly");
  }
  function spawn() {
    model.userData.load(missiles);
    wave++;
    waveStart = elapsed;
    preferred = null;
    lock = null;
    track = 0;
    const count = campaign === 1 ? Math.min(3, wave) : mission.size;
    for (let i = 0; i < count; i++) {
      const name = vintage
        ? hangars[campaign === 2 ? 3 : 2][(stage + i + wave) % 5]
        : names[(names.indexOf(plane) + 12 + i * 3 + stage + wave - 1) % 30];
      const obj = aircraft(name);
      scene.add(obj);
      obj.position
        .copy(p.pos)
        .add(
          V(
            [0, -245, 320][i] * (wave % 2 ? 1 : -1),
            [0, 75, -60][i] + (mission.type === 2 ? 85 : 0),
            -[390, 700, 940][i] * (vintage ? 0.58 : 1),
          ).applyQuaternion(p.q),
        );
      obj.position.y = max(
        obj.position.y,
        land.height(obj.position.x, obj.position.z) + 150,
      );
      enemies.push({
        obj,
        hp: stage >= 18 ? 4 : 3,
        name,
        visible: true,
        vel: forward(p.q).multiplyScalar(p.speed * 0.83),
        id: i,
        next: elapsed + 5 + i * 1.2,
      });
    }
  }
  function clear() {
    keys.clear();
    drag = null;
    mouseFire = tap = false;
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
    land.index = -1;
    configure(campaign);
  };
  $("#plane").onchange = () => {
    chosen[campaign] = $("#plane").value;
    select();
  };
  $("#map").onchange = map;
  listen(window, "blur", () => {
    if (mode === "fly") pause();
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden && mode === "fly") pause();
  });
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.altKey) return;
    if (mode === "fly" && !e.repeat && e.code === "KeyR") {
      const contacts = enemies.filter((e) => e.visible);
      preferred =
        contacts[(contacts.indexOf(preferred || lock) + 1) % contacts.length] ||
        null;
    }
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
  hud.oncontextmenu = (e) => e.preventDefault();
  let drag = null;
  hud.onmousedown = (e) => {
    if (mode !== "fly") return;
    e.preventDefault();
    if (e.button === 0) mouseFire = tap = true;
    if (e.button === 2) drag = [e.clientX, e.clientY];
  };
  listen(window, "mouseup", (e) => {
    if (e.button === 0) mouseFire = false;
    if (e.button === 2) {
      drag = null;
      aimX = aimY = 0;
    }
  });
  listen(window, "mousemove", (e) => {
    if (mode === "fly" && drag && e.buttons & 2) {
      aimX = clamp((e.clientX - drag[0]) / 110, -1, 1);
      aimY = clamp((e.clientY - drag[1]) / 110, -1, 1);
    }
  });
  const pad = $(".pad");
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
  };
  pad.onpointermove = (e) => {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const rect = pad.getBoundingClientRect();
    aimX = clamp((e.clientX - rect.left - rect.width / 2) / 43, -1, 1);
    aimY = clamp((e.clientY - rect.top - rect.height / 2) / 43, -1, 1);
    $(".pad i").style.transform =
      "translate(" + aimX * 38 + "px," + aimY * 38 + "px)";
  };
  pad.onlostpointercapture = () => {
    aimX = aimY = 0;
    $(".pad i").style.transform = "";
  };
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
    if (preferred && preferred.hp <= 0) preferred = null;
    let best = 0.969,
      selected = null;
    for (const e of enemies) {
      const pos = e.obj.position,
        to = p.pos.clone().sub(pos),
        dist = to.length(),
        d = to.normalize(),
        alignment = -d.dot(dir);
      const offset = pos
        .clone()
        .sub(p.pos)
        .applyQuaternion(p.q.clone().invert());
      const az = Math.atan2(offset.x, -offset.z);
      if (elapsed >= (e.scan || 0)) {
        e.scan = elapsed + 0.09;
        e.visible = dist < 3000;
        for (let u = 0.04; e.visible && u < 1; u += 0.04) {
          const sample = p.pos.clone().lerp(pos, u);
          if (sample.y <= land.height(sample.x, sample.z)) e.visible = false;
        }
      }
      if (
        e.visible &&
        (!e.echo || Math.cos(az - elapsed * PI) > 0.996 || lock === e)
      ) {
        e.echo = pos.clone();
        e.ping = elapsed;
      }
      if (alignment > best && e.visible && (!preferred || preferred === e)) {
        best = alignment;
        selected = e;
      }
      const t = elapsed + e.id * 8;
      const patrol = V(
        0.74 * sin(t * 0.132),
        0.14 * sin(t * 0.31),
        -cos(t * 0.132),
      );
      if (elapsed - waveStart < 3 && e.id === 0) patrol.copy(e.vel).normalize();
      if (mission.type === 1 && elapsed - waveStart < 5 && e.id > 0) {
        const side = e.id === 1 ? 1 : -1;
        patrol
          .set(side * (wave % 2 ? 1 : -1) * 0.42, -0.05, -1)
          .applyQuaternion(p.q);
      }
      if (mission.type === 2 && elapsed - waveStart < 5) patrol.y = 0.16;

      if (dist > 1350 || (elapsed - waveStart > 8 && sin(t * 0.22) > 0.25))
        patrol.copy(d);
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
        e.visible &&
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
    if (preferred && !preferred.visible) preferred = null;
    track = selected && lock === selected ? track + dt : 0;
    lock = selected;
    cool -= dt;
    burst -= dt;
    if ((key("Space") || mouseFire || tap) && cool <= 0 && ammo > 0) {
      shot(
        p.pos,
        dir
          .clone()
          .multiplyScalar(p.speed + 860)
          .addScaledVector(V().randomDirection(), 2),
      );
      cool = 0.066;
      tap = false;
      ammo--;
      bang(0.046);
    }
    if (key("KeyM") && lock && track > 0.85 && missiles && burst <= 0) {
      shot(p.pos, dir.clone().multiplyScalar(p.speed + 410), lock);
      missiles--;
      model.userData.load(missiles);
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
            if (campaign === 1 && hits > progress[1]) record();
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
    else if (!enemies.length && !sparks.length) {
      if (wave >= mission.waves) settle();
      else {
        ammo = Math.min(vintage ? 760 : 520, ammo + 180);
        if (!vintage && plane !== "F-117") missiles = min(4, missiles + 2);
        spawn();
      }
    } else if (!ammo && !missiles && !rounds.length && enemies.length)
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
    c.fillStyle = "#041825b0";
    c.fillRect(9, 9, w < 550 ? 159 : 208, 113);
    text(
      plane +
        " · " +
        (first ? "座舱" : "追尾") +
        "　" +
        hits +
        "/" +
        (campaign === 1 ? "∞" : mission.goal),
      18,
      28,
      "#fff",
    );
    text(
      "机体 " + max(0, p.hp) + "%　油门 " + Math.round(p.throttle * 100) + "%",
      18,
      49,
    );
    text("机炮 " + ammo + " 发", 18, 71, ammo < 80 ? "#ff916d" : "#fff");
    const armed = !vintage && plane !== "F-117";
    const stateLabel = !armed
      ? "无挂载"
      : missiles === 0
        ? "已耗尽"
        : burst > 0
          ? "冷却中"
          : track > 0.85
            ? "已锁定"
            : lock
              ? "锁定 " + Math.floor((track / 0.85) * 100) + "%"
              : "搜索中";
    text(
      "导弹 " + missiles + " 枚　" + stateLabel,
      18,
      94,
      track > 0.85 && missiles ? "#ffce6e" : "#fff",
    );
    if (armed)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i < missiles ? green : "#57717c";
        c.fillRect(18 + i * 19, 104, 15, 5);
      }
    text("波次 " + wave, armed ? 102 : 18, 115);
    c.textAlign = "center";
    if (w > 790) {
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
      if (!e.visible) continue;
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
        text(
          (preferred === e ? "◆ " : "") +
            e.name +
            "  " +
            Math.round(dist) +
            " m",
          x,
          y - 23,
          color,
        );
        if (lock === e && !locked && missiles) {
          c.strokeStyle = "#ffce6e";
          c.beginPath();
          c.arc(x, y, 23, -PI / 2, -PI / 2 + PI * 2 * min(1, track / 0.85));
          c.stroke();
        }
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
    if (!vintage) {
      const range = enemies.some(
        (e) => e.echo && e.echo.distanceTo(p.pos) > 1050,
      )
        ? 3000
        : 1100;
      const small = w < 850 || h < 510,
        r = small ? 41 : 66,
        x = w - r - 17,
        y = h > 540 ? h - r - 64 : Math.max(110, h * 0.43);
      c.fillStyle = "#041c20cc";
      c.beginPath();
      c.arc(x, y, r, 0, PI * 2);
      c.fill();
      ring(x, y, r);
      ring(x, y, r / 2, "#498775");
      line(x - r, y, x + r, y, "#498775");
      line(x, y - r, x, y + r, "#498775");
      for (let j = 0; j < 16; j++) {
        const a = elapsed * PI - j * 0.035;
        line(
          x,
          y,
          x + r * sin(a),
          y - r * cos(a),
          "rgba(95,252,162," + (0.55 - j * 0.033) + ")",
        );
      }
      text("▲", x, y + 5);
      for (const e of enemies) {
        if (!e.echo || elapsed - e.ping > 2.15) continue;
        const d = e.echo
          .clone()
          .sub(p.pos)
          .applyQuaternion(p.q.clone().invert());
        const scale = r / range;
        if (Math.hypot(d.x, d.z) > range) continue;
        const X = x + d.x * scale,
          Y = y + d.z * scale;
        c.globalAlpha = max(0.28, 1 - (elapsed - e.ping) / 2.5);
        c.fillStyle = e === lock ? "#ffd053" : "#ff7561";
        c.fillRect(X - 3, Y - 3, 6, 6);
        if (e === preferred || e === lock) ring(X, Y, 7, "#ffcf63");
        if (abs(d.y) > 80) text(d.y > 0 ? "+" : "−", X + 9, Y + 4);
        c.globalAlpha = 1;
      }
      text(range / 1000 + " km", x, y + r + 16);
    }
    const target =
      preferred ||
      lock ||
      enemies
        .filter((e) => e.visible)
        .sort(
          (a, b) =>
            a.obj.position.distanceToSquared(p.pos) -
            b.obj.position.distanceToSquared(p.pos),
        )[0];
    if (target && target.hp > 0) {
      const d = target.obj.position.clone().sub(p.pos),
        alt = Math.round(d.y);
      const local = d.clone().applyQuaternion(p.q.clone().invert());
      const hour =
        (Math.round((Math.atan2(local.x, -local.z) * 6) / PI) + 12) % 12 || 12;
      const info =
        target.name +
        " · " +
        hour +
        " 点钟 · " +
        Math.round(d.length()) +
        " m · " +
        (alt >= 0 ? "+" : "") +
        alt +
        " m";
      const width = c.measureText(info).width + 20;
      c.fillStyle = "#061723ba";
      c.fillRect(cx - width / 2, h - 37, width, 28);
      text(info, cx, h - 18, "#ffda92");
    }
    const warning =
      p.speed < fleet[plane][9]
        ? "失速 · 压低机头"
        : p.pos.y - max(0, land.height(p.pos.x, p.pos.z)) < 130
          ? "拉起！"
          : max(abs(p.pos.x), abs(p.pos.z)) > 15400
            ? "接近边界 · 请返航"
            : elapsed < 5
              ? "瞄准白圈按左键开火　 / 　V 切换视角"
              : "";
    if (warning && (elapsed > 5 || w > 770))
      text(warning, cx, max(65, h * 0.18), "#fff3a8");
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
