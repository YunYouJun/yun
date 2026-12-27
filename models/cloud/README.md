# 小云 · Cloud Studio

[YunLeFun/bot](https://github.com/YunLeFun/bot) 的白云蓝眼是默认配色，经典蓝云白眼沿用 [xiaoyunBrand](../../mascot/src/presets/xiaoyun-cloud.ts)。轮廓和眼位取自[小云 SVG](../../mascot/assets/xiaoyun-cloud.svg)。这个目录是独立的 Three.js 示例，原生 DOM 版 `@yunyoujun/mascot` 无需安装任何 3D 依赖。

## 体验

使用 Node.js ≥ 22.18、pnpm 和支持 WebGL 2 的浏览器。从仓库根目录执行：

```sh
cd models/cloud
pnpm install
pnpm dev
```

打开 <http://127.0.0.1:4174/>。面板可切换配色、表情和圆角图标预览。Q弹度从 0% 到 100% 调整按压幅度与回弹阻尼，默认 75%。

- **戳一戳**　点在云朵上，触点凹下去，波纹从那里向外扩散。
- **拉一拉**　按住某一点往外拖，松开观察回弹。拖出画布再松开也能归位。
- **摸摸头**　鼠标轻扫头顶或脸颊，触屏按住后横向轻揉。也可用 Tab 和 Enter 操作下方三个体验按钮。
- 开启系统“减少动态效果”后，停止漂浮、自动眨眼、跟随及形变。保留表情选择、腮红和短暂眨眼反馈。

## 接入

给容器设置宽高。Vite 会打包默认的 [assets/cloud.glb](assets/cloud.glb)，也可通过 `url` 指定同一模型的部署地址。

```ts
import { createCloud } from './src/cloud.ts'

const cloud = await createCloud(document.querySelector<HTMLElement>('#cloud')!, {
  theme: 'bot',
  expression: 'idle',
  bounciness: 0.75,
})

cloud.setExpression('happy')
cloud.playAction('spin')
cloud.setTheme('classic')
cloud.setBounciness(0.9)
cloud.poke()

// 容器卸载时
cloud.destroy()
```

| 方法 | 参数与效果 |
| --- | --- |
| `setExpression(name)` | `idle`、`happy`、`thinking`、`shy`、`surprised`、`sleepy`、`worry`、`wink`。兼容 `error` 作为 `worry` 的别名 |
| `playAction(name)` | `hop`、`spin`、`nod`、`shake`、`blink` 一次性叠加在当前表情上 |
| `setTheme(name)` | `bot` 白云蓝眼或 `classic` 蓝云白眼 |
| `setBounciness(value)` | 数值限制在 0–1 |
| `poke(point?)` | 默认轻戳正面。可传静止网格局部坐标 `{ x, y, z }`，单位与 GLB 一致 |
| `pet()`、`tug()` | 触发抚摸或拉扯示范 |
| `setIconPreview(enabled)` | 切换居中取景及投影。圆角蓝底和方形容器由示例 CSS 提供 |
| `reset()`、`destroy()` | 重置动作与配色，或释放事件、帧循环、画布和 GPU 资源 |

## Blender 制作与重建

在 `models/cloud/` 中运行。使用 Blender 内置的 Python 和 NumPy。脚本面向 Blender ≥ 4.4，在 macOS Blender 5.3.0、Python 3.13 上验证过。命令从空场景开始，覆盖本目录的生成文件，手改的工程请另存。

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" -b --factory-startup -noaudio --python-exit-code 1 -P authoring/build.py -- --render
pnpm validate
```

省略 `--render` 只生成 GLB 和 Blender 工程。快速试光可用 `--render --width 512 --samples 10`，默认主视图宽 1080、48 采样。

- [authoring/sculpt.py](authoring/sculpt.py) 把 SVG 的大圆与横向胶囊合成一个封闭曲面，沿深度拓宽过渡带，在曲面上松弛细分二十面体。云体有 10,242 个顶点、20,480 个三角形。正面看向 +Z，+Y 朝上，10 个 SVG 单位对应 1 个 GLB 单位。
- [authoring/build.py](authoring/build.py) 构建材质、相机、柔光箱和表情。打开 `local/cloud.blend`，用左右方向键切换帧 1–8。每帧有命名标记，两眼有独立形态键，腮红由 Rose 材质的 Opacity 节点控制。
- [src/expressions.json](src/expressions.json) 为 Blender 和浏览器共用。每只眼的四个参数依次是笔画弧长的一半、笔画半径、旋转角度（度）、圆弧张角的一半（弧度）。左右对称坐标，`gaze` 为眼位偏移，`tilt` 为偏航、俯仰和侧倾（度）。
- `assets/cloud.glb` 是可独立预览的纯几何模型。包含 `Cloud`、`Eye_left`、`Eye_right` 和两片带顶点透明度渐变的 `Blush_left`、`Blush_right`。默认腮红近乎透明，便于 glTF 保留混合模式。原生表情键留在本地工程，交互动效由代码驱动。
- [src/cloud.ts](src/cloud.ts) 在变形后的三角形上拾取触点，用重心坐标映射回静止曲面。[src/jelly.ts](src/jelly.ts) 逐顶点施加局部法线位移和拖拽衰减。[src/motion.ts](src/motion.ts) 通过弹簧控制跟随与回弹，整体缩放比例为 `(1/√h, h, 1/√h)`。局部凹陷和拉扯是视觉近似。
- [src/surface.ts](src/surface.ts) 在同一张静止曲面坐标系中计算弧线距离场和腮红，避免独立贴片在挤压时穿插。实时只绘制云体和柔和的地面投影。

## 验证与审阅

```sh
pnpm typecheck
pnpm test
pnpm validate
pnpm build
pnpm exec playwright install chromium  # 缺少 Chromium 时
pnpm verify
```

`pnpm verify` 临时启动 Vite 生产预览，驱动 Chromium 的时钟截取形变过程，检查实际渲染像素、触屏输入和减少动态效果，再以真实时钟采样拖拽帧率。帧率受 GPU 和浏览器环境影响。

| 本地文件（均由脚本重建） | 内容 |
| --- | --- |
| `local/cycles/turnaround.png` | 正面、斜侧、侧面、背面、俯视和经典蓝 |
| `local/cycles/expressions.png` | 从左至右、从上至下对应工程第 1–8 帧 |
| `local/cycles/*.png` | 各视角及表情单图 |
| `local/validator.json` | Khronos glTF Validator 完整报告，有错误或警告时命令失败 |
| `local/webgl/sheet.png` | 从生产版浏览器截图汇总的 16 个状态 |
| `local/webgl/*.png` | 配色、图标、表情、动作、交互、触屏和减少动态效果的完整截图 |

角色设定见 [set.md](../../set.md)，小云原设画师 [Ai_Floverse](https://twitter.com/Ai_Floverse)。遵循仓库的 [CC BY-NC-SA 4.0](../../CC-BY-NC-SA-4.0) 许可。
