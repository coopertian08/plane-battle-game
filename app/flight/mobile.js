const labels = {
  accelerate: "加速",
  brake: "减速",
  fuel: "补油",
  rollLeft: "左滚",
  rollRight: "右滚",
  hardLeft: "左急转",
  hardRight: "右急转",
  gun: "机炮",
  missile: "导弹",
  flare: "干扰弹",
  view: "视角",
  pause: "暂停",
};
const actions = Object.keys(labels);
const storageKey = "air-supremacy-touch-v1";
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Integrate finger travel, not displacement from a fixed centre. A stationary
// finger generates no further steering. Limit the queue after a fast flick.
export function swipeInput() {
  let x = 0,
    y = 0;
  return {
    move(dx, dy, short) {
      const scale = 1.45 / Math.max(280, short);
      x = clamp(x + dx * scale, -0.32, 0.32);
      y = clamp(y - dy * scale, -0.32, 0.32);
    },
    take(dt) {
      if (!(dt > 0)) return [0, 0];
      const horizontal = clamp(x / dt, -1, 1),
        vertical = clamp(y / dt, -1, 1);
      x -= horizontal * dt;
      y -= vertical * dt;
      return [horizontal, vertical];
    },
    reset() {
      x = y = 0;
    },
  };
}

export function arrange(width, height, saved = {}) {
  const portrait = height > width;
  const size = Math.max(
    38,
    Math.min(58, Math.floor((Math.min(width, height) - 30) / 6)),
  );
  const gap = size + 6,
    edge = size / 2 + 12;
  const left = (i) => edge + i * gap,
    right = (i) => width - left(i);
  const bottom = (i) => height - edge - i * gap;
  const slots = {
    accelerate: [left(0), bottom(1)],
    brake: [left(0), bottom(0)],
    fuel: [left(0), bottom(2)],
    hardLeft: [left(1), bottom(0)],
    hardRight: [left(2), bottom(0)],
    rollLeft: [left(1), bottom(1)],
    rollRight: [left(2), bottom(1)],
    gun: [right(0), bottom(0)],
    missile: [right(1), bottom(0)],
    flare: [right(0), bottom(1)],
    view: [right(1), edge],
    pause: [right(0), edge],
  };
  const points = {};
  for (const action of actions) {
    const xy = saved?.[action];
    const [x, y] =
      Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite)
        ? [xy[0] * width, xy[1] * height]
        : slots[action];
    points[action] = [
      clamp(x, edge, width - edge),
      clamp(y, edge, height - edge),
    ];
  }
  const overlap = Object.values(points).some(([x, y], i, all) =>
    all.slice(0, i).some(([a, b]) => Math.hypot(x - a, y - b) < size + 1),
  );
  return {
    size,
    points: overlap ? slots : points,
    orientation: portrait ? "portrait" : "landscape",
  };
}

export function mobileControls($, listen, press, release, pause, view, active) {
  const surface = $("#hud"),
    layer = $(".touch"),
    editor = $("#editor");
  const touch =
    navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
  $("#flight").classList.toggle("mobile", touch);
  const markup = actions
    .map((k) => '<button data-action="' + k + '">' + labels[k] + "</button>")
    .join("");
  layer.innerHTML = markup;
  editor.innerHTML =
    '<div id="editKeys">' +
    markup +
    '</div><aside><strong>拖动按键调整位置</strong><div><button id="resetKeys">重置</button><button id="cancelKeys">取消</button><button id="saveKeys">保存</button></div><small id="editTip"></small></aside>';
  const swipe = swipeInput();
  let finger = null,
    drag = null,
    saved = {},
    draft,
    layout;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {}
  function place(btn, [x, y]) {
    btn.style.left = x + "px";
    btn.style.top = y + "px";
  }
  function render() {
    const w = $("#flight").clientWidth,
      h = $("#flight").clientHeight;
    const orientation = h > w ? "portrait" : "landscape";
    layout = arrange(w, h, (draft || saved)[orientation]);
    for (const panel of [layer, $("#editKeys")]) {
      panel.style.setProperty("--diameter", layout.size + "px");
      for (const btn of panel.children)
        place(btn, layout.points[btn.dataset.action]);
    }
    $("#editTip").textContent =
      (h > w ? "竖屏" : "横屏") + "布局 · 上滑抬头，下滑低头";
  }
  function clear() {
    finger = null;
    swipe.reset();
    for (const btn of layer.children) {
      if (btn.classList.contains("held")) release(btn.dataset.action);
      btn.classList.remove("held");
    }
  }
  listen(window, "resize", () => {
    clear();
    drag = null;
    render();
  });
  render();
  $("#customTouch").onclick = () => {
    draft = structuredClone(saved);
    editor.showModal();
    render();
  };
  editor.onclose = () => {
    draft = null;
    drag = null;
    render();
  };
  $("#cancelKeys").onclick = () => editor.close();
  $("#resetKeys").onclick = () => {
    delete draft[layout.orientation];
    render();
  };
  $("#saveKeys").onclick = () => {
    saved = draft;
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      $("#editTip").textContent = "仅本次有效，点取消退出";
      return;
    }
    editor.close();
  };
  for (const btn of $("#editKeys").children) {
    const action = btn.dataset.action;
    btn.onpointerdown = (e) => {
      if (drag) return;
      const [x, y] = layout.points[action];
      drag = { id: e.pointerId, x: e.clientX - x, y: e.clientY - y };
      btn.setPointerCapture(e.pointerId);
      btn.classList.add("held");
    };
    btn.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const r = layout.size / 2 + 12,
        w = $("#flight").clientWidth,
        h = $("#flight").clientHeight;
      const x = clamp(e.clientX - drag.x, r, w - r),
        y = clamp(e.clientY - drag.y, r, h - r);
      const bar = editor.querySelector("aside").getBoundingClientRect();
      if (
        x > bar.left - r &&
        x < bar.right + r &&
        y > bar.top - r &&
        y < bar.bottom + r
      )
        return;
      if (
        Object.entries(layout.points).some(
          ([k, [a, b]]) =>
            k !== action && Math.hypot(x - a, y - b) < layout.size + 2,
        )
      )
        return;
      layout.points[action] = [x, y];
      (draft[layout.orientation] ??= {})[action] = [x / w, y / h];
      place(btn, [x, y]);
    };
    btn.onlostpointercapture = (e) => {
      if (drag?.id === e.pointerId) drag = null;
      btn.classList.remove("held");
    };
  }
  for (const btn of layer.children) {
    const action = btn.dataset.action;
    btn.onpointerdown = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      btn.classList.add("held");
      if (action === "pause") pause();
      else if (action === "view") view();
      else press(action);
    };
    btn.onlostpointercapture = () => {
      release(action);
      btn.classList.remove("held");
    };
  }
  listen(surface, "pointerdown", (e) => {
    if (!active() || e.pointerType === "mouse" || finger) return;
    e.preventDefault();
    surface.setPointerCapture(e.pointerId);
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  listen(surface, "pointermove", (e) => {
    if (finger?.id !== e.pointerId) return;
    swipe.move(
      e.clientX - finger.x,
      e.clientY - finger.y,
      Math.min(surface.clientWidth, surface.clientHeight),
    );
    finger.x = e.clientX;
    finger.y = e.clientY;
  });
  listen(surface, "lostpointercapture", (e) => {
    if (finger?.id === e.pointerId) finger = null;
  });
  listen(surface, "pointercancel", (e) => {
    if (finger?.id === e.pointerId) clear();
  });
  return { touch, clear, swipe };
}
