import { mobileControls } from "./mobile.js";
import {
  damageState,
  impact,
  damagePart,
  impairment,
  startFall,
} from "./damage.js";
import {
  approachRecorder,
  descend,
  touchDown,
  afterImpact,
  plume,
  impactSound,
} from "./crash.js";
import { smokeTrail } from "./smoke.js";
import { settings } from "./settings.js";
import { attitude, mouseAxis, flightInput } from "./controls.js";
import { aircraft, assetURL } from "./airframes.js";
import { createBay } from "./bay.js";
import { depot } from "./depot.js";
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
import { fleet, V, part, missileModel } from "./models.js";
import { world, maps, combatRadius } from "./world";
import { cockpit } from "./cockpit";
import "./style.css";
const { max, min, abs, sin, cos, PI } = Math;
const { clamp, damp } = T.MathUtils;
const names = Object.keys(fleet);
const forward = (q) => V(0, 0, -1).applyQuaternion(q);
const up = (q) => V(0, 1, 0).applyQuaternion(q);
function release(group) {
  group.traverse((m) => {
    m.userData.retired = true;
    if (m.isInstancedMesh) m.dispose();
    m.geometry?.dispose();
    m.material?.map?.dispose();
    m.material?.dispose();
  });
}
export function launch(root, rules) {
  root.innerHTML = `<div id="flight"><canvas id="gl"></canvas><canvas id="hud"></canvas>
<dialog id="depot"><header><strong id="depotTitle"></strong><button id="closeDepot">返回</button></header><nav id="tabs"><button>商店</button><button>升级</button><button>蓝图</button><button>仓库</button></nav><div id="receipt" aria-live="polite"></div><div id="stock"></div></dialog>
<dialog id="settings"></dialog>
<div class="top" hidden><button id="decoy" data-code="flare">干扰弹</button><button id="view">视角</button><button id="pause">暂停</button></div>
<div class="touch" hidden></div><dialog id="editor" aria-label="自定义触屏按键"></dialog>
<div class="brief"><section id="collection" hidden>
<div class="serial">HANGAR　 /　01</div>
<h1>战机机库</h1><div id="total"></div>
<select id="catalog" aria-label="查看机型"></select>
<div class="asset"><span id="modelKind"></span><a download id="blendSource">下载 Blender 源文件 ↓</a></div>
<div id="specs"></div><div id="parts"></div><div id="details"></div>
<button id="purchase" class="primary"></button>
<div id="status" aria-live="polite"></div>
<button id="equip">选用战机</button> <button id="return">返回任务</button>
</section><section id="mainPanel">
<div class="serial">AIR SUPREMACY　 /　1.7 3D版</div>
<h1>空中霸权</h1>
<div class="guide" id="objective"></div>
<div id="options"><div id="funds"></div><nav id="tools"><button>机库</button><button>商店</button><button>升级</button><button>蓝图</button><button>仓库</button></nav>
<div id="modes"></div>
<label for="stage" id="stageTitle">作战关卡</label><select id="stage"></select>
<label for="plane" id="fleetTitle">出击战机</label><select id="plane"></select>
<label for="map" id="mapTitle">作战空域</label><select id="map">${maps.map((n) => "<option>" + n + "</option>").join("")}</select>
<div id="mission"></div></div>
<div id="reward"></div>
<button class="primary" id="start">进入座舱　 →</button>
<div class="guide"><div id="guide"></div><div id="help"></div></div>
<div style="margin-top:12px;display:flex;gap:8px"><button id="back" hidden>返回机库</button><button id="openSettings">设置</button><button id="classic">经典 2D 版</button></div>
</section></div><button id="inspect">拖动查看机身　 /　重置视角</button></div>`;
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
  const camera = new T.PerspectiveCamera(65, 1, 0.06, 180000);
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
    smoke,
    crash = null,
    wrecks = [],
    enemies = [],
    rounds = [],
    sparks = [],
    mode = "menu",
    first = true,
    clock = 0,
    elapsed = 0,
    last = performance.now(),
    anim,
    launchRequested = false,
    master,
    pointer = null,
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
  const controls = settings($, (prefs) => {
    if (master) master.gain.value = prefs.volume / 100;
  });
  const label = controls.key;
  const keys = new Set(),
    abort = new AbortController();
  const listen = (node, event, fn) =>
    node.addEventListener(event, fn, { signal: abort.signal });
  const mobile = mobileControls(
    $,
    listen,
    press,
    (action) => keys.delete(action),
    pause,
    view,
    () => mode === "fly",
  );
  function resize() {
    w = hud.width = root.firstChild.clientWidth;
    h = hud.height = root.firstChild.clientHeight;
    camera.clearViewOffset();
    camera.aspect = w / h;
    if (mode === "menu") {
      camera.fov = 31;
      camera.setViewOffset(
        w,
        h,
        w / h < 0.8 ? 0 : -w * 0.2,
        w / h < 0.8 ? h * 0.285 : 0,
        w,
        h,
      );
    }
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      min(
        1.5,
        devicePixelRatio,
        (low ? (mode === "menu" ? 1000 : 600) : 1950) / max(w, h),
      ),
    );
    renderer.setSize(w, h, false);
  }
  resize();
  listen(window, "resize", resize);
  function sound() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = controls.prefs.volume / 100;
      master.connect(audio.destination);
      engine = audio.createOscillator();
      engine.type = vintage ? "sawtooth" : "triangle";
      volume = audio.createGain();
      volume.gain.value = 0;
      engine.connect(volume).connect(master);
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
    osc.connect(gain).connect(master);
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
    if (next === "over" || (next === "menu" && mode === "pause"))
      earned = store.earn(stage, hits, won);
    mode = next;
    resize();
    $("#reward").textContent =
      next === "over" && campaign === 1
        ? "最高纪录　" + progress[1] + " 架"
        : "";
    if (next === "over" && earned) $("#reward").textContent += "　" + earned;
    $("#mainPanel .serial").textContent =
      next === "menu"
        ? "AIR SUPREMACY　 /　1.7 3D版"
        : modes[campaign] +
          (campaign === 1 ? "" : "　 /　第 " + (stage + 1) + " 关");
    const flying = next === "fly";
    hud.classList.toggle(
      "mouseFlight",
      flying && controls.prefs.mode === "mouse",
    );
    $(".brief").hidden = flying;
    $(".top").hidden = $(".touch").hidden = !flying;
    $("#options").hidden = next !== "menu";
    $("#inspect").hidden = next !== "menu";
    $("#back").hidden = next === "menu";
    $("#mainPanel h1").textContent = title || "空中霸权";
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
    model = aircraft(plane, release);
    model.userData.load(4 + store.levels(plane).missiles);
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
    smoke = smokeTrail(scene);
    wrecks = [];
    crash = null;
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
    won = false,
    mouseFire = false,
    tap = false;
  let mods,
    maxAmmo,
    maxMissiles,
    maxHp,
    scanRange,
    flare = 0,
    heat = 0,
    refuels = 0,
    decoys = 0,
    kick = 0,
    firingSide = 1,
    earned = "";
  const store = depot($, rules, hangars[0], () => configure(campaign, stage));
  store.migrate(hangars, progress);
  const bay = createBay(release);
  let preview = null,
    detail = null;
  const catalog = hangars.flat().filter(Boolean);
  function centerPart(k = null) {
    detail = k;
    orbit = 0;
    elevation = 0.45;
    zoom = 1;
  }
  function refreshBay(message = "") {
    const n = preview,
      owned = store.owns(n),
      rank = store.levels(n);
    $("#catalog").innerHTML = catalog
      .map(
        (a) =>
          '<option value="' +
          a +
          '">' +
          (store.owns(a) ? "已拥有" : "未解锁") +
          "　" +
          a +
          "</option>",
      )
      .join("");
    $("#catalog").value = n;
    $("#blendSource").href = assetURL(n, true);
    $("#total").textContent =
      "拥有 " +
      catalog.filter(store.owns).length +
      " / 40　 ·　" +
      store.balance();
    const [l, b] = fleet[n];
    $("#specs").textContent = "机长 " + l + " m　翼展 " + b + " m";
    $("#parts").innerHTML = rules.upgradeCatalog
      .map(
        (a) =>
          '<button data-part="' +
          a.key +
          '" aria-pressed="' +
          (a.key === detail) +
          '">' +
          a.label +
          " <small>" +
          rank[a.key] +
          "/" +
          a.max +
          "</small></button>",
      )
      .join("");
    const spec = rules.upgradeCatalog.find((a) => a.key === detail);
    const [cost, ok] =
      owned && detail ? store.inspect(n, detail) : store.unlockInfo(n);
    const story = hangars[2].includes(n) ? 2 : hangars[3].includes(n) ? 3 : 0;
    const source = missions(story).findIndex((a) => a.reward === n);
    $("#details").textContent =
      (spec ? spec.description + " " : "") +
      (!owned
        ? modes[story] + "第 " + (source + 1) + " 关首通获得蓝图。 " + cost
        : detail
          ? cost
          : "选择升级项目，查看对应机身位置。");
    $("#purchase").hidden = owned && !detail;
    $("#purchase").textContent = owned
      ? "升级" + (spec?.label || "")
      : "使用蓝图解锁";
    $("#purchase").disabled = !ok;
    $("#equip").disabled = !owned || progress[0] < gates[story];
    $("#equip").textContent =
      progress[0] < gates[story] ? "剧情尚未开放" : "选用战机";
    $("#status").textContent = message;
  }
  function openBay(n, k) {
    preview = n;
    centerPart(k);
    $("#collection").hidden = false;
    $("#mainPanel").hidden = true;
    refreshBay();
    backdrop.scrollTop = 0;
  }
  $("#catalog").onchange = (e) => openBay(e.target.value);
  $("#parts").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      centerPart(b.dataset.part);
      refreshBay();
    }
  };
  $("#purchase").onclick = () => {
    const result = store.owns(preview)
      ? store.improve(preview, detail)
      : store.build(preview);
    refreshBay(result);
  };
  function closeBay(equip) {
    const n = preview;
    const m = equip
      ? hangars[2].includes(n)
        ? 2
        : hangars[3].includes(n)
          ? 3
          : campaign === 1
            ? 1
            : 0
      : campaign;
    if (equip) chosen[m] = n;
    preview = null;
    centerPart();
    $("#collection").hidden = true;
    $("#mainPanel").hidden = false;
    configure(m, m === campaign ? stage : undefined);
    backdrop.scrollTop = 0;
  }
  $("#return").onclick = () => closeBay(false);
  $("#equip").onclick = () => closeBay(true);
  $("#tools").onclick = (e) => {
    const t = e.target.textContent;
    if (!e.target.matches("button")) return;
    if (t === "机库" || t === "升级")
      openBay(plane, t === "升级" ? "engine" : null);
    else store.open(plane, t);
  };
  let orbit = 0,
    elevation = 0.45,
    zoom = 1,
    orbitStart = null;
  $("#inspect").onclick = () => {
    centerPart();
    if (preview) refreshBay();
    orbit = 0;
    elevation = 0.45;
    zoom = 1;
  };
  const backdrop = $(".brief");
  backdrop.onpointerdown = (e) => {
    if (e.target !== backdrop || mode !== "menu") return;
    orbitStart = [e.clientX, e.clientY, orbit, elevation];
    backdrop.setPointerCapture(e.pointerId);
  };
  backdrop.onpointermove = (e) => {
    if (!orbitStart || !backdrop.hasPointerCapture(e.pointerId)) return;
    orbit = orbitStart[2] + (e.clientX - orbitStart[0]) * 0.009;
    elevation = clamp(
      orbitStart[3] + (e.clientY - orbitStart[1]) * 0.007,
      -1.2,
      1.45,
    );
  };
  backdrop.onlostpointercapture = () => {
    orbitStart = null;
  };
  listen(backdrop, "wheel", (e) => {
    if (e.target !== backdrop || mode !== "menu" || w < 730) return;
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.65, 1.8);
  });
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
    const roster = inventory(m);
    store.sync(roster);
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
          (a.open ? "" : "　·　机库解锁") +
          "</option>",
      )
      .join("");
    $("#plane").value = chosen[m];
    $("#mission").textContent =
      m === 1
        ? "连续迎战来袭编队，每波结束补充弹药。"
        : maps[mission.map] +
          "　/　" +
          ["迎面截击", "双翼夹击", "高空编队"][mission.type] +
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
            ? "首通奖励　" + mission.reward + " 蓝图"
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
    const plan = unlock ? store.plan(unlock) : "";
    state("over", "任务完成");
    const notice =
      campaign === 0 && stage === 4
        ? " · 无尽模式开放"
        : campaign === 0 && stage === 9
          ? " · 美日剧情开放"
          : "";
    $("#reward").textContent =
      (unlock ? "获得　" + plan + notice : "关卡完成") +
      (saved ? "" : "　存档不可用") +
      "　" +
      earned;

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
    smoke.clear();
    crash = null;
    for (const item of [...enemies, ...rounds, ...sparks, ...wrecks]) {
      scene.remove(item.obj);
      release(item.obj);
    }
    if (pit) {
      camera.remove(pit.g);
      release(pit.g);
    }
    wrecks = [];
    pit = cockpit(vintage);
    camera.add(pit.g);
    scene.add(camera);
    enemies = [];
    rounds = [];
    sparks = [];
    hits = elapsed = cool = burst = flash = 0;
    first = true;
    mods = store.levels(plane);
    flash = heat = flare = kick = 0;
    maxHp = 100 + mods.armor * 22;
    maxAmmo = (vintage ? 760 : 520) + mods.ammo * 240;
    maxMissiles = vintage || plane === "F-117" ? 0 : 4 + mods.missiles;
    scanRange = 3000 + mods.radar * 500;
    refuels = 1 + mods.tanker;
    decoys = 2 + mods.countermeasures;
    camera.fov = 65 + mods.radar * 1.5;
    camera.updateProjectionMatrix();
    const [, , , , , , , , speed, stall] = fleet[plane];
    p = {
      approach: approachRecorder(),
      damage: damageState(plane),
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
      hp: maxHp,
      roll: 0,
      bank: 0,
      pitch: 0,
      yaw: 0,
    };
    ammo = maxAmmo;
    missiles = maxMissiles;
    wave = 0;
    won = false;
    spawn();
    state("fly");
  }
  function spawn() {
    model.userData.load(missiles);
    wave++;
    const count = campaign === 1 ? Math.min(3, wave) : mission.size;
    for (let i = 0; i < count; i++) {
      const name = vintage
        ? hangars[campaign === 2 ? 3 : 2][(stage + i + wave) % 5]
        : names[(names.indexOf(plane) + 12 + i * 3 + stage + wave - 1) % 30];
      const obj = aircraft(name, release);
      obj.userData.load(vintage || name === "F-117" ? 0 : 2);
      scene.add(obj);
      obj.position
        .copy(p.pos)
        .add(
          V(
            [90, -360, 430][i] * (wave % 2 ? 1 : -1),
            [35, 95, -82][i] + (mission.type === 2 ? 85 : 0),
            -[2210, 2440, 2700][i] * (vintage ? 0.58 : 1),
          ).applyQuaternion(p.q),
        );
      obj.position.y = max(
        obj.position.y,
        land.height(obj.position.x, obj.position.z) + 150,
      );
      enemies.push({
        obj,
        damage: damageState(name),
        hp: stage >= 18 ? 4 : 3,
        name,
        visible: true,
        vel: p.pos
          .clone()
          .sub(obj.position)
          .normalize()
          .multiplyScalar(p.speed * 0.76),
        id: i,
        next: elapsed + 1.15 + i * 0.45,
        salvo: 0,
        missiles: vintage || name === "F-117" ? 0 : 2,
        launch: elapsed + 1.7 + i * 1.65,
        commit: 0,
        breakUntil: 0,
      });
    }
  }
  function clear() {
    keys.clear();
    launchRequested = false;
    pointer = null;
    mouseFire = tap = false;
    aimX = aimY = 0;
    mobile.clear();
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
    camera.fov = 65;
    camera.updateProjectionMatrix();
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
  function press(action) {
    if (mode !== "fly" || !action) return;
    keys.add(action);
    if (action === "fuel" && refuels && p.fuel < 0.98) {
      p.fuel = 1;
      refuels--;
    }
    if (action === "flare" && decoys && flare <= 0) {
      decoys--;
      flare = 3;
      bang(0.08);
    }
    if (action === "view") view();
    if (action === "missile") launchRequested = true;
    if (action === "gun") tap = true;
  }
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.altKey || $("#settings").open || $("#depot").open)
      return;
    const action = controls.action(e.code);
    if (
      (action === "pause" || e.code === "Escape") &&
      (mode === "fly" || mode === "pause")
    ) {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    if (mode !== "fly" || !action) return;
    e.preventDefault();
    if (!e.repeat) press(action);
  });
  listen(window, "keyup", (e) => keys.delete(controls.action(e.code)));
  for (const btn of root.querySelectorAll("[data-code]")) {
    btn.onpointerdown = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      press(btn.dataset.code);
    };
    btn.onlostpointercapture = () => keys.delete(btn.dataset.code);
  }
  hud.oncontextmenu = (e) => e.preventDefault();
  hud.onmousedown = (e) => {
    if (mode !== "fly") return;
    e.preventDefault();
    if (e.button === 0) mouseFire = tap = true;
    if (e.button === 2) press("flare");
  };
  listen(window, "mouseup", (e) => {
    if (e.button === 0) mouseFire = false;
    if (e.button === 2) keys.delete("flare");
  });
  hud.onpointermove = (e) => {
    if (
      mode !== "fly" ||
      e.pointerType !== "mouse" ||
      controls.prefs.mode !== "mouse"
    )
      return;
    const rect = hud.getBoundingClientRect();
    pointer = [
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    ];
    aimX = mouseAxis(pointer[0] * 2 - 1);
    aimY = mouseAxis(1 - pointer[1] * 2);
  };
  hud.onpointerleave = () => {
    if (pointer) {
      pointer = null;
      aimX = aimY = 0;
    }
  };
  function gunMount(side) {
    const [length, span] = fleet[plane];
    return V(
      side * min(4.7, span * 0.26),
      -length * 0.041,
      -length * 0.112,
    ).applyQuaternion(p.q);
  }
  function shot(
    origin,
    vel,
    target = null,
    hostile = false,
    missile = !!target,
  ) {
    const obj = missile ? missileModel() : new T.Group();
    scene.add(obj);
    const color = hostile ? 0xff5832 : 0xffba4b;
    const luminous = (c, opacity = 1) =>
      new T.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
    if (missile) {
      obj.scale.setScalar(1.35);
      for (const [r, len, col] of [
        [0.22, 4, 0xff7620],
        [0.123, 2.5, 0xfffbbb],
      ])
        part(
          obj,
          new T.ConeGeometry(r, len, 14),
          luminous(col),
          0,
          0,
          1.45 + len / 2,
        ).rotation.x = Math.PI / 2;
    } else {
      part(
        obj,
        new T.CylinderGeometry(0.068, 0.082, 0.49, 10),
        0xda9835,
      ).rotation.x = -Math.PI / 2;
      part(
        obj,
        new T.ConeGeometry(0.069, 0.22, 10),
        0xeebd82,
        0,
        0,
        -0.34,
      ).rotation.x = -Math.PI / 2;
      for (const [r, len, c] of [
        [0.11, 4, 0xfffaaa],
        [0.17, 12, color],
      ])
        part(
          obj,
          new T.ConeGeometry(r, len, 10),
          luminous(c, 0.8),
          0,
          0,
          len / 2,
        ).rotation.x = Math.PI / 2;
    }
    obj.position.copy(origin);
    rounds.push({
      obj,
      vel,
      target,
      hostile,
      missile,
      ttl: missile ? 6 : 2.6,
      age: 0,
      trail: [],
    });
  }
  // Display a lead cue without steering or altering cannon shots.
  function aimPoint(e, origin = p.pos) {
    const point = e.obj.position.clone();
    for (let i = 0; i < 3; i++) {
      const t = point.distanceTo(origin) / (p.speed + 860);
      point.copy(e.obj.position).addScaledVector(e.vel, t);
      point.y += 4.905 * t * t;
    }
    return point;
  }
  function nearest() {
    let pick = null,
      dist = Infinity;
    for (const e of enemies) {
      const d = e.obj.position.distanceToSquared(p.pos);
      if (d < dist) {
        pick = e;
        dist = d;
      }
    }
    return pick;
  }
  function landWreck(f) {
    touchDown(f, land);
    const effect = plume(f);
    scene.add(effect.obj);
    sparks.push(effect);
    impactSound(audio, master, f.water);
    if (f === crash) {
      if (volume) volume.gain.value = 0;
      if (f.ground) f.reason = f.water ? "战机落水" : "撞击地面";
      else f.reason += f.water ? " · 坠海" : " · 坠地";
    }
  }
  const key = (k) => Number(keys.has(k));
  function step(dt) {
    elapsed += dt;
    flash = max(0, flash - dt);
    const [, , , , , , , , vmax, stall, rate] = fleet[plane];
    p.throttle = clamp(
      p.throttle + (key("accelerate") - key("brake")) * dt * 0.44,
      0,
      1,
    );
    flare = max(0, flare - dt);
    kick = max(0, kick - dt);
    heat = clamp(
      heat +
        dt *
          ((p.throttle > 0.88 ? 0.054 + mods.speed * 0.008 : -0.075) -
            mods.engine * 0.009),
      0,
      1,
    );
    p.fuel = max(
      0,
      p.fuel -
        (dt * (0.0005 + 0.0012 * p.throttle ** 2) * (1 + mods.speed * 0.055)) /
          (1 + mods.fuelTank * 0.2),
    );
    const faults = impairment(p.damage, elapsed);
    const authority =
      faults.control *
      clamp((p.speed / stall - 0.6) * 1.4, 0.18, 1) *
      (0.65 + (p.hp / maxHp) * 0.35);
    const [sx, sy] = mobile.swipe.take(dt);
    const input = flightInput(key, aimX + sx, aimY + sy);
    input.bank += faults.bank;
    input.yaw += faults.yaw;
    input.pull += faults.pitch;
    attitude(p, input, authority, rate, dt);
    const f = forward(p.q),
      lift = up(p.q);
    p.load = clamp(
      1 + p.pitch * 2 + abs(input.bank) * abs(p.yaw) * 1.6,
      -2.5,
      min(vintage ? 5 : 9, (p.speed / stall) ** 2),
    );
    const thrust =
      faults.thrust *
      (vintage ? 7 : 29) *
      (p.fuel ? p.throttle : 0) *
      (0.6 + (p.hp / maxHp) * 0.4) *
      (1 + mods.engine * 0.045 + mods.speed * 0.075) *
      (heat > 0.95 ? 0.62 : 1);
    const drag =
      faults.drag * (vintage ? 6 : 27) +
      (vintage ? 6 : 27) * (p.speed / vmax) ** 2 +
      1.7 +
      0.17 * p.load ** 2;
    // Deploy the air brake while slowing down, then coast at the reduced throttle.
    const airBrake =
      key("brake") * (vintage ? 8 : 32) * clamp(p.speed / stall - 1, 0, 1);
    p.speed = max(23, p.speed + (thrust - drag - airBrake - f.y * 9.81) * dt);
    const dir = f
      .clone()
      .multiplyScalar(p.speed)
      .addScaledVector(lift, faults.lift * p.load * 9.81 * dt);
    dir.y -= 9.81 * dt;
    dir.normalize();
    p.q.premultiply(new T.Quaternion().setFromUnitVectors(f, dir)).normalize();
    p.approach.record(p.pos, p.q, elapsed - dt);
    p.damage.previous.copy(p.pos);
    p.pos.addScaledVector(dir, p.speed * dt);
    model.position.copy(p.pos);
    model.quaternion.copy(p.q);
    smoke.step(dt);
    smoke.emit(model, p.damage, elapsed, p.hp < maxHp * 0.35);
    updateWrecks(dt);
    if (engine) engine.frequency.value = 42 + p.throttle * 57;
    if (p.pos.y < max(0, land.height(p.pos.x, p.pos.z)) + 4)
      return lose("撞击地面", true);
    if (max(abs(p.pos.x), abs(p.pos.z)) > combatRadius)
      return state("over", "飞离战区");
    // Only sample the pilot's sight on a launch press. No persistent target.
    let best = cos((6 * PI) / 180),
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
        e.visible = dist < scanRange;
        for (let u = 0.04; e.visible && u < 1; u += 0.04) {
          const sample = p.pos.clone().lerp(pos, u);
          if (sample.y <= land.height(sample.x, sample.z)) e.visible = false;
        }
      }
      if (e.visible && (!e.echo || Math.cos(az - elapsed * PI) > 0.996)) {
        e.echo = pos.clone();
        e.ping = elapsed;
      }
      if (launchRequested && alignment > best && e.visible) {
        best = alignment;
        selected = e;
      }
      const t = elapsed + e.id * 8,
        side = e.id % 2 ? 1 : -1;
      const heading = e.vel.clone().normalize();
      const damage = impairment(e.damage, elapsed);
      const speed =
        Math.max(0.32, 1 - damage.drag * 0.42) *
        clamp(p.speed * 0.84, fleet[e.name][9] * 1.38, fleet[e.name][8] * 0.87);
      const aspect = heading.dot(d);
      const attack = d
        .clone()
        .multiplyScalar(dist)
        .addScaledVector(dir, (p.speed * dist) / (speed + 840))
        .normalize();
      if (dist < 285 && e.breakUntil < elapsed) e.breakUntil = elapsed + 1.3;
      const patrol = attack.clone();
      if (elapsed < e.breakUntil)
        patrol
          .copy(heading)
          .addScaledVector(V(-heading.z, 0, heading.x), side * 0.76)
          .addScaledVector(V(0, 1, 0), 0.21);
      else if (aspect < 0.35 && dist < 1500) {
        patrol.addScaledVector(V(-heading.z, 0, heading.x), side * 0.55);
        patrol.y += 0.24 * sin(t);
      } else if (e.id && dist > 1300 && aspect < 0.95) patrol.x += side * 0.32;
      const terrain = land.height(
        pos.x + heading.x * speed * 2,
        pos.z + heading.z * speed * 2,
      );
      if (pos.y < terrain + 230 || pos.y < 180) patrol.y = max(0.85, patrol.y);
      patrol.y += damage.pitch;
      patrol.normalize();
      const turn = new T.Quaternion().setFromUnitVectors(heading, patrol);
      const angle = heading.angleTo(patrol);
      const factor = min(
        1,
        (dt *
          damage.control *
          (vintage ? 0.51 : 0.59 + min(stage, 20) * 0.007)) /
          max(0.00001, angle),
      );
      const course = heading
        .clone()
        .applyQuaternion(new T.Quaternion().slerp(turn, factor));
      course.applyAxisAngle(V(0, 1, 0), damage.yaw * dt);
      e.damage.previous.copy(pos);
      e.vel.copy(course).multiplyScalar(speed);
      pos.addScaledVector(e.vel, dt);
      pos.y = max(pos.y, land.height(pos.x, pos.z) + 45);
      e.obj.lookAt(pos.clone().sub(e.vel));
      e.bank = damp(
        e.bank || 0,
        clamp(heading.cross(patrol).y * 2, -1, 1),
        4,
        dt,
      );
      e.obj.rotateZ(e.bank + damage.bank);
      smoke.emit(e.obj, e.damage, elapsed, e.hp <= 1);
      e.obj.userData.animate(elapsed, e.vel.length());
      if (dist < 13) return lose("空中相撞");
      // Burst fire and a separate, interruptible missile lock.
      const facing = course.dot(d);
      if (
        e.visible &&
        elapsed >= e.next &&
        dist < 1250 &&
        dist > 55 &&
        facing > 0.935
      ) {
        const aim = d.clone().multiplyScalar(dist);
        for (let j = 0; j < 3; j++) {
          const t = aim.length() / 940;
          aim
            .copy(d)
            .multiplyScalar(dist)
            .addScaledVector(dir, p.speed * t);
        }
        aim.y += 4.905 * (aim.length() / 940) ** 2;
        aim.addScaledVector(V().randomDirection(), 3.6 + dist * 0.005);
        shot(pos, aim.normalize().multiplyScalar(940), null, true);
        e.salvo = (e.salvo + 1) % 4;
        e.next = elapsed + (e.salvo ? 0.14 : 1.58);
      }
      const tracking =
        e.visible &&
        e.missiles > 0 &&
        dist > 520 &&
        dist < 2250 &&
        facing > 0.96 &&
        !flare;
      e.commit = tracking ? e.commit + dt : 0;
      if (
        e.commit > 1.46 &&
        elapsed > e.launch &&
        !rounds.some((b) => b.hostile && b.target && !b.lost)
      ) {
        shot(
          pos
            .clone()
            .add(
              e.obj.userData
                .hardpoint(e.missiles)
                .applyQuaternion(e.obj.quaternion),
            ),
          course.clone().multiplyScalar(480),
          p,
          true,
        );
        e.obj.userData.load(--e.missiles);
        e.commit = 0;
        e.launch = elapsed + 12;
        bang(0.14);
      }
    }
    cool -= dt;
    burst -= dt;
    if ((key("gun") || mouseFire || tap) && cool <= 0 && ammo > 0) {
      firingSide = ammo % 2 ? 1 : -1;
      const muzzle = gunMount(firingSide);
      const origin = p.pos.clone().add(muzzle);
      // Both wing guns converge on the sight line at 480 m.
      const velocity = dir
        .clone()
        .multiplyScalar(480)
        .sub(muzzle)
        .normalize()
        .multiplyScalar(860)
        .addScaledVector(dir, p.speed)
        .addScaledVector(V().randomDirection(), 1.4);
      shot(origin, velocity);
      rounds.at(-1).side = firingSide;
      kick = 0.052;
      cool = 0.066;
      tap = false;
      ammo--;
      bang(0.046);
    }
    if (launchRequested && missiles && burst <= 0) {
      const rail = model.userData.hardpoint(missiles).applyQuaternion(p.q);
      shot(
        p.pos.clone().add(rail),
        dir
          .clone()
          .multiplyScalar(p.speed + (selected ? 95 : 650))
          .addScaledVector(up(p.q), -8),
        selected,
        false,
        true,
      );
      missiles--;
      model.userData.load(missiles);
      burst = 1.1;
      bang(0.1);
    }
    launchRequested = false;
    for (const b of rounds) {
      b.ttl -= dt;
      b.age += dt;
      if (b.missile || b.age < 0.2) {
        b.trail.unshift(b.obj.position.clone());
        if (b.trail.length > (b.missile ? 28 : 8)) b.trail.pop();
      }
      if (b.hostile && b.target) {
        if (flare && !b.lost) {
          b.lost = true;
          b.vel.addScaledVector(up(p.q), -210);
        }
        if (!b.lost) {
          const desired = p.pos.clone().sub(b.obj.position);
          desired.addScaledVector(dir, (p.speed * desired.length()) / 990);
          b.vel.lerp(
            desired.normalize().multiplyScalar(570),
            1 - Math.exp(-dt * 1.7),
          );
        }
      } else if (b.target && b.target.hp > 0) {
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
      if (b.hostile) {
        if (b.lost) continue;
        const hit = impact(
          model,
          p.damage,
          prev,
          b.obj.position,
          b.missile ? 19 : 0,
        );
        if (!hit) continue;
        const fatal = damagePart(p.damage, hit, b.missile);
        p.hp = fatal ? 0 : p.hp - (b.missile ? 27 : 6);
        flash = 0.26;
        b.ttl = 0;
        bang(0.12);
        if (p.hp <= 0) return lose(fatal ? "机头中弹" : "战机损毁");
      } else
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const hit = impact(
            e.obj,
            e.damage,
            prev,
            b.obj.position,
            b.missile ? 21 : 0,
          );
          if (!hit) continue;
          const fatal = damagePart(e.damage, hit, b.missile);
          e.hp = fatal ? 0 : e.hp - (b.missile ? 5 : 1 + mods.firepower * 0.28);
          b.ttl = 0;
          if (e.hp <= 0) {
            hits++;
            if (campaign === 1 && hits > progress[1]) record();
            wrecks.push(startFall(e.obj, e.damage, e.vel.clone()));
            bang(0.1);
          }
          break;
        }
    }
    enemies = enemies.filter((e) => e.hp > 0);
    advanceEffects(dt);
    if (!enemies.length && !sparks.length && !wrecks.length) {
      if (wave >= mission.waves) settle();
      else {
        ammo = Math.min(maxAmmo, ammo + 180);
        if (!vintage && plane !== "F-117")
          missiles = min(maxMissiles, missiles + 2);
        spawn();
      }
    } else if (!ammo && !missiles && !rounds.length && enemies.length)
      state("over", "弹药耗尽");
  }
  function advanceEffects(dt) {
    for (const b of sparks) {
      b.ttl -= dt;
      b.update(dt);
    }
    const alive = (b) => {
      if (b.ttl > 0) return true;
      scene.remove(b.obj);
      release(b.obj);
      return false;
    };
    rounds = rounds.filter(alive);
    sparks = sparks.filter(alive);
  }
  function updateWrecks(dt) {
    wrecks = wrecks.filter((w) => {
      if (w.impact === undefined) {
        if (descend(w, dt, land, false)) landWreck(w);
        else smoke.emit(w.obj, w.damage, elapsed, true);
        return true;
      }
      if (!afterImpact(w, dt)) return true;
      scene.remove(w.obj);
      release(w.obj);
      return false;
    });
  }
  function lose(reason, ground = false) {
    mode = "fall";
    first = false;
    clear();
    hud.classList.remove("mouseFlight");
    $(".top").hidden = $(".touch").hidden = true;
    if (volume) volume.gain.value = 0.009;
    for (const item of [...rounds, ...enemies]) item.obj.visible = false;
    if (!p.damage.sites.size)
      p.damage.sites.set("机身", { local: V(), next: 0, severity: 1 });
    crash = startFall(model, p.damage, forward(p.q).multiplyScalar(p.speed));
    crash.reason = reason;
    crash.ground = ground;
    if (ground) {
      p.approach.record(p.pos, p.q, elapsed, true);
      smoke.clear();
    }
    crash.offset = crash.dir
      .clone()
      .multiplyScalar(-1)
      .applyAxisAngle(V(0, 1, 0), 0.78);
    if (!ground) bang(0.16);
  }
  function fall(dt) {
    elapsed += dt;
    smoke.step(dt);
    advanceEffects(dt);
    updateWrecks(dt);
    if (crash.impact !== undefined) {
      if (afterImpact(crash, dt)) state("over", crash.reason);
    } else if (
      crash.ground
        ? !p.approach.play(model, dt)
        : descend(crash, dt, land, true)
    ) {
      landWreck(crash);
    } else if (!crash.ground) smoke.emit(model, p.damage, elapsed, true);
    p.pos.copy(model.position);
    p.q.copy(model.quaternion);
    p.speed = crash.impact === undefined ? crash.velocity.length() : 0;
  }
  function effects() {
    const c = ctx;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const b of rounds) {
      if (!b.missile && b.age > 0.185) continue;
      const points = [b.obj.position, ...b.trail].map((v) =>
        v.clone().project(camera),
      );
      // Bridge the near-field segment to the outer canopy edge. Historical
      // world-space samples can pass behind the moving camera between frames.
      if (first && b.side) {
        if (b.age < 0.071) {
          const tip = points[0],
            fade = clamp((0.071 - b.age) / 0.036, 0, 1);
          if (tip.z < 1 && tip.z > -1) {
            const port = w * (0.5 + 0.426 * b.side),
              level = h * 0.674;
            const x = ((1 + tip.x) * w) / 2,
              y = ((1 - tip.y) * h) / 2;
            const streak = c.createLinearGradient(port, level, x, y);
            streak.addColorStop(0, "#ff872500");
            streak.addColorStop(0.16, "#ff872500");
            streak.addColorStop(0.25, "#ff9f34");
            streak.addColorStop(0.96, "#fff0af");
            c.globalAlpha = fade * 0.84;
            c.strokeStyle = streak;
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(port, level);
            c.lineTo(x, y);
            c.stroke();
          }
        }
        continue;
      }
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          d = points[i];
        if (
          a.z > 1 ||
          d.z > 1 ||
          a.z < -1 ||
          d.z < -1 ||
          Math.abs(a.x) > 2 ||
          Math.abs(d.x) > 2
        )
          continue;
        c.beginPath();
        c.moveTo(((a.x + 1) * w) / 2, ((1 - a.y) * h) / 2);
        c.lineTo(((d.x + 1) * w) / 2, ((1 - d.y) * h) / 2);
        c.lineCap = "round";
        c.globalAlpha =
          (1 - i / (points.length + 1)) * (b.missile ? 0.38 : 0.85);
        c.strokeStyle = b.missile
          ? "#c9d7e3"
          : b.hostile
            ? "#ff4730"
            : "#ffab26";
        c.lineWidth = b.missile ? 3 + i * 0.37 : 3;
        c.stroke();
        if (!b.missile) {
          c.strokeStyle = "#fff6be";
          c.lineWidth = 1.3;
          c.stroke();
        }
      }
    }
    if (kick > 0) {
      const gun = p.pos.clone().add(gunMount(firingSide)).project(camera);
      const x = w * (first ? 0.5 + 0.426 * firingSide : (1 + gun.x) / 2),
        y = h * (first ? 0.674 : (1 - gun.y) / 2);
      const glow = c.createRadialGradient(x, y, 0, x, y, h * 0.09);
      glow.addColorStop(0, "#ffe7a7");
      glow.addColorStop(0.24, "#ffb03f99");
      glow.addColorStop(1, "#ff731400");
      c.globalAlpha = kick * 14;
      c.fillStyle = glow;
      c.fillRect(x - h * 0.1, y - h * 0.1, h * 0.2, h * 0.2);
    }
    c.restore();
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
      pitch = Math.asin(clamp(f.y, -1, 1)),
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
      "机体 " +
        Math.round((max(0, p.hp) * 100) / maxHp) +
        "%　油门 " +
        Math.round(p.throttle * 100) +
        "%",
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
          : mobile.touch
            ? "点按导弹"
            : label("missile") + " 发射";
    text("导弹 " + missiles + " 枚　" + stateLabel, 18, 94, "#fff");
    if (armed)
      for (let i = 0; i < maxMissiles; i++) {
        c.fillStyle = i < missiles ? green : "#57717c";
        c.fillRect(18 + i * 10, 104, 8, 5);
      }
    text("波次 " + wave, armed ? 105 : 18, 115);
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
      const color = "#ff6954";
      if (local.z < 0 && x > 28 && x < w - 28 && y > 28 && y < h - 28) {
        c.strokeStyle = color;
        c.strokeRect(x - 15, y - 15, 30, 30);
        text(e.name + "  " + Math.round(dist) + " m", x, y - 23, color);
        if (dist < 1500) {
          const lead = aimPoint(e).project(camera);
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
        ? scanRange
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
        c.fillStyle = "#ff7561";
        c.fillRect(X - 3, Y - 3, 6, 6);
        if (abs(d.y) > 80) text(d.y > 0 ? "+" : "−", X + 9, Y + 4);
        c.globalAlpha = 1;
      }
      text(range / 1000 + " km", x, y + r + 16);
    }
    const target =
      enemies
        .filter((e) => e.visible)
        .sort(
          (a, b) =>
            a.obj.position.distanceToSquared(p.pos) -
            b.obj.position.distanceToSquared(p.pos),
        )[0] || nearest();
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
        " m" +
        (local.z > 0
          ? mobile.touch
            ? "　后方 · 急转"
            : "　后方 · " +
              label("hardLeft") +
              " / " +
              label("hardRight") +
              " 急转"
          : !target.visible
            ? "　雷达失联"
            : "");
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
          : max(abs(p.pos.x), abs(p.pos.z)) > combatRadius - 4800
            ? "接近边界 · 请返航"
            : elapsed < 5
              ? mobile.touch
                ? "滑屏转向 · 上滑抬头 · 按住机炮开火"
                : "瞄准白圈按左键开火　 / 　" + label("view") + " 切换视角"
              : "";
    if (warning && (elapsed > 5 || w > 770))
      text(warning, cx, max(65, h * 0.18), "#fff3a8");
    if (w > 530) {
      c.textAlign = "left";
      text(
        "油 " +
          Math.round(p.fuel * 100) +
          "%　" +
          (mobile.touch ? "补油" : label("fuel")) +
          " ×" +
          refuels +
          "　干扰弹 ×" +
          decoys,
        16,
        140,
      );
      if (heat > 0.6)
        text("引擎温度 " + Math.round(heat * 100) + "%", 16, 160, "#ffb751");
    }
    c.textAlign = "left";
    let row = 0;
    for (const [name, site] of p.damage.sites) {
      const severe = site.severity >= 1;
      text(
        name + (severe ? " 重损" : " 受损"),
        16,
        182 + row++ * 19,
        severe ? "#ff674b" : "#ffcf78",
      );
    }
    const inbound = rounds.find((b) => b.hostile && b.target && !b.lost);
    const warningLock = enemies.some(
      (e) => e.commit > 0.18 && elapsed > e.launch - 1,
    );
    if (inbound || warningLock) {
      c.textAlign = "center";
      text(
        inbound
          ? "导弹来袭　" +
              Math.round(inbound.obj.position.distanceTo(p.pos)) +
              (mobile.touch ? " m　·　点按干扰弹" : " m　·　右键释放干扰弹")
          : "敌机正在锁定",
        cx,
        h * 0.31,
        "#ff5442",
      );
    }
    if (flare) {
      c.textAlign = "center";
      text("干扰弹生效中", cx, h * 0.26, "#ffdf82");
    }
    if (pointer) {
      const x = pointer[0] * w,
        y = pointer[1] * h;
      ring(x, y, 9, "#e5ffff");
      c.fillStyle = "#fff";
      c.fillRect(x - 1, y - 1, 3, 3);
    }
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
    if (mode === "fall")
      while (dt > 0 && mode === "fall") {
        const sub = min(dt, 1 / 90);
        fall(sub);
        dt -= sub;
      }
    ctx.clearRect(0, 0, w, h);
    if (mode === "menu") {
      const n = preview || plane;
      bay.draw(
        renderer,
        w,
        h,
        n,
        detail,
        store.levels(n).missiles,
        orbit,
        elevation,
        zoom,
        dt,
        clock,
      );
      anim = requestAnimationFrame(frame);
      return;
    }
    const [l, span] = fleet[plane];
    {
      model.position.copy(p.pos);
      model.quaternion.copy(p.q);
      model.visible = !first && (crash?.impact === undefined || crash.water);
      model.userData.animate(elapsed, p.speed);
      camera.quaternion.copy(p.q);
      camera.position.copy(p.pos);
      pit.g.visible = first;
      if (crash) {
        const distance =
          max(37, max(l, span) * (2.05 + 0.21 * min(7, crash.time))) +
          (crash.impact || 0) * 6;
        const focus = crash.anchor
          ? crash.anchor
              .clone()
              .lerp(p.pos, 0.48)
              .setY(crash.anchor.y + (crash.water ? 3 : 6))
          : p.pos;
        camera.position.copy(focus).addScaledVector(crash.offset, distance);
        camera.position.y = max(
          focus.y + distance * 0.42,
          land.height(camera.position.x, camera.position.z) + 6,
        );
        for (let i = 1; i < 8; i++) {
          const u = i / 8,
            probe = focus.clone().lerp(camera.position, u);
          camera.position.y = max(
            camera.position.y,
            focus.y + (land.height(probe.x, probe.z) + 1 - focus.y) / u,
          );
        }
        camera.lookAt(focus);
      } else if (first) pit.update(p);
      else {
        camera.position
          .addScaledVector(forward(p.q), -max(l * 1.42, span * 1.55))
          .addScaledVector(up(p.q), l * 0.52);
        camera.rotateX(-0.105);
      }
    }
    const shake = crash
      ? crash.impact === undefined
        ? 0
        : ((crash.water ? 0.012 : 0.03) *
            Math.exp(-5 * crash.impact) *
            controls.prefs.shake) /
          100
      : ((kick * 0.065 + flash * 0.045) * controls.prefs.shake) / 100;
    if (shake) {
      camera.rotateX(shake * sin(elapsed * 143));
      camera.rotateY(shake * cos(elapsed * 181));
    }
    for (const b of rounds) {
      if (!crash && b.side) b.obj.visible = !first || b.age > 0.022;
    }
    land.update(camera);
    land.sky.position.copy(camera.position);
    renderer.render(scene, camera);
    if (mode === "fly") {
      effects();
      overlay();
    }
    if (mode === "fall" && crash.impact > 2.1) {
      ctx.fillStyle =
        "rgba(5,10,16," + min(0.64, (crash.impact - 2.1) * 1.2) + ")";
      ctx.fillRect(0, 0, w, h);
    }
    anim = requestAnimationFrame(frame);
  }
  anim = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(anim);
    abort.abort();
    release(scene);
    bay.dispose();
    renderer.dispose();
    audio?.close();
    root.replaceChildren();
  };
}
