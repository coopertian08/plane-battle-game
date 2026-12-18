export const modes = ["关卡出击", "无尽模式", "美国剧情", "日本剧情"];
export const gates = [0, 5, 10, 10];
export const hangars = [
  [
    "歼-8",
    "F-16",
    "MiG-29",
    "歼-7",
    "F-5",
    "MiG-21",
    "歼-10",
    "F-4",
    "MiG-23",
    "歼轰-7",
    "F-14",
    "Su-27",
    "歼-11",
    "F-18",
    "MiG-31",
    "歼-15",
    "F-15",
    "Su-30",
    "歼-16",
    "F-18C",
    "Su-33",
    "FC-31",
    "F-117",
    "MiG-35",
    "歼-35",
    "F-35",
    "Su-35",
    "F-22",
    "Su-57",
    "歼-20",
  ],
  null,
  ["P-40", "F4F", "SBD", "PBY", "B-17"],
  ["A6M Zero", "Ki-43", "D3A", "E13A", "G4M"],
];
const operations = [
  "海峡初战 雪岭巡逻 赤沙突袭 珊瑚截击 港湾防线 礁岛清剿 雨林伏击 远海追踪 季风航线 湾区封锁 山口守卫 沙海双翼 海峡利刃 群岛猎手 港口危机 外海屏障 丛林上空 海面追击 西风防线 舰队警戒 冰峰截击 赤地突围 深海猎场 破晓空袭 双岛决战 远洋风暴 天际防线",
  "无限拦截",
  "战争前夕 珍珠港防空 珊瑚海搜索 中途岛反击 瓜岛航空战 菲律宾海",
  "战争前夕 珍珠港突袭 印度洋突进 中途岛警戒 瓜岛争夺 莱特湾防线",
].map((s) => s.split(" "));
const terrain = [
  [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3, 4, 5,
    8, 0,
  ],
  [],
  [3, 4, 3, 5, 6, 7],
  [3, 4, 8, 5, 6, 9],
];
export const saveKey = "plane-battle-3d-v1";
export function loadProgress(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {}
  return operations.map((ops, i) =>
    Math.min(
      i === 1 ? 999999 : ops.length,
      Math.max(0, Number.isSafeInteger(data?.[i]) ? data[i] : 0),
    ),
  );
}
export function inventory(m, progress) {
  const group = m === 1 ? 0 : m,
    list = hangars[group],
    base = group === 0 ? 3 : 1;
  return list.map((name, i) => ({
    name,
    requires: Math.max(0, i - base + 1),
    open: i < base + progress[group],
  }));
}
export function missions(m) {
  return operations[m].map((title, i) => {
    const waves =
      m === 1
        ? Infinity
        : m === 0
          ? 1 + Math.floor(i / 9)
          : 1 + Math.floor(i / 3);
    const size = m === 1 ? 3 : m === 0 ? 1 + Math.min(2, i % 9) : 2 + (i % 2);
    const type = i % 3;
    return {
      title,
      map: terrain[m][i],
      waves,
      size,
      type,
      goal: waves * size,
      reward: hangars[m]?.[i + (m === 0 ? 3 : 1)],
    };
  });
}
export function finish(progress, m, i, hits) {
  const updated = [...progress];
  if (progress[0] < gates[m]) return updated;
  if (m === 1) updated[1] = Math.max(hits, updated[1]);
  else if (i === progress[m] && hits >= missions(m)[i]?.goal) updated[m]++;
  return updated;
}
