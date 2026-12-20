# 飞机模型

40 架飞机共用 Blender 4.3 的网格构建工具。每架的机身与翼面数据在 profiles.py、fleet.json 中。尺寸沿用游戏设定，细节为美术近似。Blender 使用米制，机头朝 +Y，GLB 导出后机头朝 -Z，+Y 向上。

## 在 Blender 里编辑

在机库选择机型并点击「下载 Blender 源文件」，也可以直接打开 public/aircraft/source 中的文件。机身、座舱、翼面、尾翼和发动机等按部件分组。保存编辑后的副本，再以 glTF Binary 格式导出到 public/aircraft，保留原文件名与 +Y 向上设置。保留 Rotor_、Sweep_ 对象名及局部原点，避免破坏螺旋桨和变后掠翼动画。挂点和部件定位信息在 app/flight/airframes.json 中。

## 用脚本重建

从项目根目录运行以下命令。重建会覆盖对应的源文件和 GLB，先备份在 Blender 中直接做的修改。

```sh
node art/airframes/dimensions.mjs
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/airframes/build.py
node --test tests/airframes.test.mjs tests/flight.test.mjs
```

只预览指定机型可以在 Blender 命令末尾追加 `-- 歼-20 F-16 B-17`。仅完整重建会更新挂点清单。构建脚本先保存分件源文件，再合并静态网格以降低实时渲染开销。游戏按需加载 GLB，加载期间或失败时使用轻量模型。

## 受损区域

修改机头、机翼或发动机布局后，在完成 Blender 导出后运行 `python3 -B art/airframes/damage.py` 更新 app/flight/zones.json。弹道先与游戏网格求交，再用机体局部坐标区分命中部件。左右以飞行员视角为准。运行 `node --test tests/damage.test.mjs` 验证各机型的发动机、弹道和坠落行为。
