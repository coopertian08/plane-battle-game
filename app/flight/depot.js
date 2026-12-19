// Use the classic game's catalog and reward settlement, with an independent 3D save.
const previousKey = "plane-battle-3d-depot-v1";
const key = previousKey + ".7";
const id = (name) =>
  name.toLowerCase().replace("歼轰", "jh").replace("歼", "j").replace("-", "");
export function depot($, rules, modern, onChange) {
  const names = Object.fromEntries(modern.map((n) => [id(n), n]));
  let data,
    tab = "商店",
    plane,
    warning = "";
  try {
    data = JSON.parse(localStorage.getItem(key));
    if (!data) {
      // Keep the previous 3D save intact. Never re-import unlocked 2D aircraft.
      const old = JSON.parse(localStorage.getItem(previousKey));
      data = {
        cash: old?.cash ?? rules.initialCredits(),
        bag: { ...(old?.bag ?? rules.readInventory()), planeBlueprints: {} },
        daily: old?.daily ?? rules.readDailyCheckin(),
        owned: {},
        levels: old?.levels ?? {},
      };
    }
  } catch {
    warning = "存储不可用，进度仅本次有效";
  }
  data ??= {
    cash: 300,
    bag: {},
    daily: { lastDate: "", streak: 0 },
    owned: {},
    levels: {},
  };
  data.bag = rules.sanitizeInventory(data.bag);
  data.cash = Math.max(0, Math.floor(Number(data.cash) || 0));
  data.vintagePlans ??= {};
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      warning = "存档失败，进度仅本次有效";
    }
    $("#funds").textContent =
      "战功 " + data.cash + "　 /　 材料 " + data.bag.materials;
  }
  function convert() {
    const result = rules.convertUnlockedPlaneBlueprints(data.bag, data.owned);
    data.cash += result.reward.credits || 0;
    data.bag = result.inventory;
  }
  function sync(roster) {
    for (const a of roster) {
      if (a.open) data.owned[id(a.name)] = true;
      if (data.owned[id(a.name)]) a.open = true;
    }
    convert();
    persist();
  }
  function grant(reward) {
    const result = rules.settleInventoryReward(data.bag, reward, data.owned);
    data.bag = result.inventory;
    data.cash += result.reward.credits || 0;
    convert();
    persist();
    return rules.formatReward(result.reward);
  }
  function daily() {
    if (!rules.canClaimDaily(data.daily)) return;
    const day = rules.getNextDailyDay(data.daily);
    const reward = structuredClone(rules.dailyRewards[day - 1]);
    if (day === 4)
      reward.planeBlueprints = { [rules.rollPlaneBlueprint(0.08)]: 1 };
    if (day === 7) {
      const gift = rules.getGiftPlane(
        data.owned,
        names[id(plane)] ? id(plane) : "j8",
      );
      if (gift) {
        reward.giftPlane = gift;
        data.owned[gift] = true;
      } else {
        reward.planeBlueprints = {};
        for (let i = 0; i < 3; i++) {
          const k = rules.rollPlaneBlueprint(0.2);
          reward.planeBlueprints[k] = (reward.planeBlueprints[k] || 0) + 1;
        }
      }
    }
    data.daily = { lastDate: rules.getTodayKey(), streak: day };
    return "第 " + day + " 天 · " + grant(reward);
  }
  const levels = (n) => rules.sanitizeUpgrades(data.levels[id(n)]);
  function transaction(action, k) {
    const bag = data.bag;
    if (action === "daily") return daily();
    if (action === "buy") {
      const pack = rules.shopPacks.find((a) => a.id === k);
      if (!pack || data.cash < pack.cost) return;
      const loot = rules.rollShopPack(pack);
      data.cash -= pack.cost;
      return pack.label + " · " + grant(loot);
    }
    if (action === "build") {
      if (
        !names[k] ||
        data.owned[k] ||
        !rules.canAffordPlane(k, data.cash, bag)
      )
        return;
      const req = rules.getPlaneUnlockRequirement(k);
      data.cash -= req.credits;
      bag.materials -= req.materials;
      bag.planeBlueprints[k] -= req.planeBlueprints;
      data.owned[k] = true;
      convert();
      persist();
      return "已解锁 " + names[k];
    }
    if (action === "upgrade") {
      const meta = rules.upgradeCatalog.find((a) => a.key === k),
        up = levels(plane);
      if (
        !meta ||
        up[k] >= meta.max ||
        !rules.canAffordUpgrade(meta, up[k], data.cash, bag)
      )
        return;
      const req = rules.getUpgradeRequirement(meta, up[k]);
      data.cash -= req.credits;
      bag.materials -= req.materials;
      if (req.blueprintKey) bag.upgradeBlueprints[k] -= req.blueprints;
      up[k]++;
      data.levels[id(plane)] = up;
      persist();
      return plane + " · " + meta.label + " 升至 " + up[k] + " 级";
    }
  }
  const row = (name, desc, action, k, caption, enabled = true) =>
    "<article><div><b>" +
    name +
    "</b><small>" +
    desc +
    "</small></div>" +
    (action
      ? '<button data-action="' +
        action +
        '" data-key="' +
        k +
        '" ' +
        (enabled ? "" : "disabled") +
        ">" +
        caption +
        "</button>"
      : "") +
    "</article>";
  function render(message = "") {
    const bag = data.bag,
      up = levels(plane),
      day = rules.getNextDailyDay(data.daily),
      claim = rules.canClaimDaily(data.daily);
    let html = "";
    if (tab === "商店") {
      html = row(
        "连续签到 · 第 " + day + " 天",
        "第 4 天送战机蓝图，第 7 天优先送未拥有战机",
        "daily",
        "",
        claim ? "领取" : "已签到",
        claim,
      );
      for (const a of rules.shopPacks)
        html += row(
          a.label,
          a.description + " · " + a.rolls + " 次抽取",
          "buy",
          a.id,
          a.cost + " 战功",
          data.cash >= a.cost,
        );
    } else if (tab === "升级") {
      for (const a of rules.upgradeCatalog) {
        const n = up[a.key],
          usable =
            !(
              (plane === "F-117" || !names[id(plane)]) &&
              a.key === "missiles"
            ) &&
            (names[id(plane)] || a.key !== "radar");
        html += row(
          a.label + "　" + n + " / " + a.max,
          a.description + "<br>" + rules.formatUpgradeRequirement(a, n),
          "upgrade",
          a.key,
          usable ? "升级" : "不适用",
          usable && n < a.max && rules.canAffordUpgrade(a, n, data.cash, bag),
        );
      }
    } else if (tab === "蓝图") {
      const list = rules.PLANE_IDS.filter((k) => !data.owned[k]).sort(
        (a, b) => bag.planeBlueprints[b] - bag.planeBlueprints[a],
      );
      for (const k of list)
        html += row(
          names[k] + "　蓝图 × " + bag.planeBlueprints[k],
          rules.formatPlaneRequirement(k),
          "build",
          k,
          "解锁",
          rules.canAffordPlane(k, data.cash, bag),
        );
      if (!list.length) html = "<p>现代战机已全部解锁</p>";
    } else {
      html = row("通用材料 × " + bag.materials, "用于战机解锁和高级改装");
      for (const n of Object.keys(data.vintagePlans))
        html += row(n + " 蓝图", "前往机库解锁");
      for (const a of rules.upgradeCatalog)
        html += row(a.label + "蓝图", "库存 × " + bag.upgradeBlueprints[a.key]);
      for (const k of rules.PLANE_IDS)
        if (bag.planeBlueprints[k])
          html += row(
            names[k] + " 战机蓝图",
            "库存 × " + bag.planeBlueprints[k],
          );
    }
    $("#stock").innerHTML = html;
    $("#depotTitle").textContent = plane + "　 /　" + $("#funds").textContent;
    $("#receipt").textContent =
      warning || message || "已拥有的战机蓝图会自动折换成战功和材料";
    for (const b of $("#tabs").children)
      b.setAttribute("aria-pressed", b.textContent === tab);
  }
  $("#tabs").onclick = (e) => {
    if (e.target.matches("button")) {
      tab = e.target.textContent;
      render();
      $("#stock").scrollTop = 0;
    }
  };
  $("#stock").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const msg = transaction(b.dataset.action, b.dataset.key);
    if (msg) {
      onChange();
      render(msg);
    }
  };
  $("#closeDepot").onclick = () => $("#depot").close();
  return {
    sync,
    migrate(groups, progress) {
      if (data.hangarVersion) return;
      for (const m of [0, 2, 3])
        groups[m]
          .slice(0, (m === 0 ? 3 : 1) + progress[m])
          .forEach((n) => (data.owned[id(n)] = true));
      data.hangarVersion = 1;
      convert();
      persist();
    },
    owns: (n) => !!data.owned[id(n)],
    balance: () => data.cash + " 战功　" + data.bag.materials + " 材料",
    plan(n) {
      if (names[id(n)]) return grant({ planeBlueprints: { [id(n)]: 1 } });
      if (data.owned[id(n)]) return grant({ credits: 100, materials: 4 });
      data.vintagePlans[n] = true;
      persist();
      return n + " 蓝图 × 1";
    },
    unlockInfo(n) {
      const k = id(n);
      if (names[k])
        return [
          rules.formatPlaneRequirement(k) +
            " · 持有 " +
            data.bag.planeBlueprints[k] +
            " 张",
          rules.canAffordPlane(k, data.cash, data.bag),
        ];
      return [
        n +
          " 蓝图 · 180 战功 · 3 材料 · 持有 " +
          (data.vintagePlans[n] ? 1 : 0) +
          " 张",
        !!data.vintagePlans[n] && data.cash >= 180 && data.bag.materials >= 3,
      ];
    },
    build(n) {
      if (names[id(n)]) return transaction("build", id(n));
      if (!this.unlockInfo(n)[1] || this.owns(n)) return;
      data.cash -= 180;
      data.bag.materials -= 3;
      delete data.vintagePlans[n];
      data.owned[id(n)] = true;
      persist();
      return "已解锁 " + n;
    },
    inspect(n, k) {
      const meta = rules.upgradeCatalog.find((a) => a.key === k),
        rank = levels(n)[k];
      const applicable =
        !(k === "missiles" && (n === "F-117" || !names[id(n)])) &&
        !(k === "radar" && !names[id(n)]);
      return [
        applicable
          ? rules.formatUpgradeRequirement(meta, rank)
          : "此机型不适用",
        this.owns(n) &&
          applicable &&
          rank < meta.max &&
          rules.canAffordUpgrade(meta, rank, data.cash, data.bag),
      ];
    },
    improve(n, k) {
      if (this.inspect(n, k)[1]) {
        plane = n;
        return transaction("upgrade", k);
      }
    },

    levels,
    open(n, t) {
      plane = n;
      tab = t;
      render();
      $("#stock").scrollTop = 0;
      $("#depot").showModal();
    },
    earn(stage, hits, win) {
      if (!hits) return "";
      const reward = {
        credits: hits * 45 + (win ? rules.getStageReward(stage + 1) : 0),
        materials: hits + (win ? 3 : 0),
      };
      if (win) {
        const meta = rules.upgradeCatalog[stage % rules.upgradeCatalog.length];
        reward.upgradeBlueprints = { [meta.key]: 1 };
        if ((stage + 1) % 3 === 0)
          reward.planeBlueprints = { [rules.rollPlaneBlueprint(0.14)]: 1 };
      }
      return grant(reward);
    },
  };
}
