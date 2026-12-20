export const bindings = {
  up: ["抬头", "KeyW"],
  down: ["低头", "KeyS"],
  left: ["左转", "KeyA"],
  right: ["右转", "KeyD"],
  hardLeft: ["左急转", "KeyQ"],
  hardRight: ["右急转", "KeyE"],
  rollLeft: ["左横滚", "KeyZ"],
  rollRight: ["右横滚", "KeyX"],
  accelerate: ["加油门", "ShiftLeft"],
  brake: ["减油门", "ControlLeft"],
  gun: ["机炮", "Space"],
  missile: ["导弹", "KeyR"],
  flare: ["干扰弹", "KeyC"],
  fuel: ["空中加油", "KeyT"],
  view: ["切换视角", "KeyV"],
  pause: ["暂停", "KeyP"],
};
export const settingsKey = "air-supremacy-3d-settings";
function valid(code) {
  return (
    typeof code === "string" &&
    /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Control(Left|Right)|Enter|Comma|Period|Slash|BracketLeft|BracketRight|Minus|Equal|Numpad[0-9])$/.test(
      code,
    )
  );
}
export function loadSettings(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {}
  const keys = Object.keys(bindings);
  function profile(source, defaults) {
    const custom = keys.map((k) => source?.[k]);
    const ok = custom.every(valid) && new Set(custom).size === keys.length;
    return Object.fromEntries(
      keys.map((k, i) => [k, ok ? custom[i] : (defaults[k] ?? bindings[k][1])]),
    );
  }
  const level = (n, d) =>
    Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : d;
  return {
    volume: level(data?.volume, 70),
    shake: level(data?.shake, 35),
    mode: data?.mode === "keyboard" ? "keyboard" : "mouse",
    mouse: profile(data?.mouse, {
      up: "ArrowUp",
      down: "ArrowDown",
      accelerate: "KeyW",
      brake: "KeyS",
    }),
    keyboard: profile(data?.keyboard, {}),
  };
}
export function rebind(codes, k, code) {
  if (!valid(code)) return false;
  const previous = Object.keys(codes).find((a) => codes[a] === code);
  if (previous) codes[previous] = codes[k];
  codes[k] = code;
  return true;
}
export function settings($, change) {
  let prefs = loadSettings(),
    editing = null;
  try {
    prefs = loadSettings(localStorage.getItem(settingsKey));
  } catch {}
  const dialog = $("#settings");
  dialog.innerHTML = `<header><div><div class="serial">SYSTEM　 /　1.7</div><h2>游戏设置</h2></div><button id="done">完成</button></header>
 <button id="customTouch">自定义触屏按键</button><nav id="controlMode"><button data-mode="mouse">鼠标飞行</button><button data-mode="keyboard">键盘飞行</button></nav><p id="scheme"></p>
 <div class="sliders">${[
   ["volume", "总音量"],
   ["shake", "画面震动"],
 ]
   .map(
     ([id, title]) =>
       `<label>${title}<input type="range" id="${id}" min="0" max="100"><output></output></label>`,
   )
   .join("")}</div>
 <h3>飞行与武器</h3><p>左键发射机炮，右键释放干扰弹。下方可改键盘操作。</p>
 <div id="bindings">${Object.entries(bindings)
   .map(
     ([k, [label]]) =>
       `<button data-bind="${k}"><span>${label}</span><kbd></kbd></button>`,
   )
   .join("")}</div>
 <footer><span id="bindTip" role="status"></span><button id="defaults">恢复默认</button></footer>`;
  const tip = $("#bindTip");
  const key = (k) => {
    const code = prefs[prefs.mode][k];
    return (
      {
        Space: "空格",
        Enter: "回车",
        ArrowUp: "↑",
        ArrowDown: "↓",
        ArrowLeft: "←",
        ArrowRight: "→",
        ShiftLeft: "Shift",
        ShiftRight: "右 Shift",
        ControlLeft: "Ctrl",
        ControlRight: "右 Ctrl",
        Comma: ",",
        Period: ".",
        Slash: "/",
        BracketLeft: "[",
        BracketRight: "]",
        Minus: "-",
        Equal: "=",
      }[code] || code.replace(/^(Key|Digit)/, "")
    );
  };
  function render(message = "点击键位进行修改，重复键位会互换。") {
    for (const btn of dialog.querySelectorAll("[data-mode]"))
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === prefs.mode));
    const mouse = prefs.mode === "mouse";
    $("#scheme").textContent = mouse
      ? "移动鼠标引导机头，回到中心停止转向。" +
        key("accelerate") +
        " 加速，" +
        key("brake") +
        " 减速。"
      : "用 " + key("up") + " 抬头，" + key("down") + " 低头。鼠标仅用于武器。";
    for (const k of ["volume", "shake"]) {
      const input = $("#" + k);
      input.value = prefs[k];
      input.nextElementSibling.textContent = prefs[k] + "%";
    }
    for (const btn of dialog.querySelectorAll("[data-bind]")) {
      const k = btn.dataset.bind;
      btn.setAttribute("aria-pressed", String(editing === k));
      btn.lastElementChild.textContent = editing === k ? "按键…" : key(k);
    }
    tip.textContent = message;
    $("#guide").textContent =
      "左键 / " +
      key("gun") +
      " 机炮　" +
      key("missile") +
      " 导弹　右键 / " +
      key("flare") +
      " 干扰弹";
    $("#help").innerHTML =
      (mouse
        ? "鼠标控制方向　"
        : key("up") + " / " + key("down") + " 抬头低头　") +
      key("left") +
      " / " +
      key("right") +
      " 转弯　" +
      key("hardLeft") +
      " / " +
      key("hardRight") +
      " 急转<br>" +
      key("rollLeft") +
      " / " +
      key("rollRight") +
      " 横滚　" +
      key("accelerate") +
      " / " +
      key("brake") +
      " 油门　" +
      key("fuel") +
      " 补油";
    $("#view").textContent = "视角 " + key("view");
    $("#pause").textContent = "暂停 " + key("pause");
    $("#decoy").textContent = "干扰弹 " + key("flare");
    if (
      navigator.maxTouchPoints > 0 ||
      matchMedia("(pointer:coarse)").matches
    ) {
      $("#guide").textContent = "上滑抬头，下滑低头，左右滑动转向";
      $("#help").textContent = "按住机炮连续开火 · 设置中可拖动触屏按键";
      $("#scheme").textContent = "滑屏控制飞行，横屏和竖屏分别保存按键位置。";
    }
  }
  function save() {
    render();
    try {
      localStorage.setItem(settingsKey, JSON.stringify(prefs));
    } catch {
      tip.textContent = "无法保存，仅本次有效。";
    }
    change(prefs);
  }
  for (const k of ["volume", "shake"])
    $("#" + k).oninput = (e) => {
      prefs[k] = Number(e.target.value);
      save();
    };
  $("#controlMode").onclick = (e) => {
    if (e.target.dataset.mode) {
      prefs.mode = e.target.dataset.mode;
      editing = null;
      save();
    }
  };
  $("#bindings").onclick = (e) => {
    const btn = e.target.closest("[data-bind]");
    if (!btn) return;
    editing = btn.dataset.bind;
    render("请按下新键，Esc 取消。");
  };
  dialog.onkeydown = (e) => {
    if (!editing) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (e.code === "Escape") {
      editing = null;
      render();
      return;
    }
    if (!rebind(prefs[prefs.mode], editing, e.code)) {
      tip.textContent = "请使用字母、数字、方向键或常用控制键。";
      return;
    }
    editing = null;
    save();
  };
  $("#defaults").onclick = () => {
    editing = null;
    prefs = loadSettings();
    save();
  };
  $("#done").onclick = () => dialog.close();
  $("#openSettings").onclick = () => {
    editing = null;
    render();
    dialog.showModal();
  };
  render();
  return {
    get prefs() {
      return prefs;
    },
    key,
    action: (code) =>
      Object.keys(prefs[prefs.mode]).find((k) => prefs[prefs.mode][k] === code),
  };
}
