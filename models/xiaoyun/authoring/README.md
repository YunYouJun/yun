# 小云 Q5.3 · 动作与轻量模型

小云原设 Ai_Floverse，YunYouJun。基于 Q5.2 改编，沿用 CC BY-NC-SA 4.0。

- 在 yun 根目录运行 `zsh models/xiaoyun/authoring/source/rebuild.zsh`。环境与输入见上级目录 README。生成物保存在独立的 Movies 目录。
- 在小云试镜中可拖动、切换侧面、背面、三种发夹、挥手和后空翻。视口宽度低于 600 像素时默认轻量模型。点「轻量模型」会重载并切换精度。HTML 为离线对照同时内嵌两种精度和 Q5，应用只需拉取选定的一份 GLB。
- 标准与轻量模型都使用 Meshopt。轻量版在 Blender 建模时降低曲线采样密度，保留动作、表情和配件接口。pack.mjs 用 Three.js 回读并逐项核验压缩前后的顶点属性、三角面绕序、形态键和动画轨道。
- model/hair.py 处理发尾和两侧云饰，face.py 处理侧脸、刘海下阴影和虹膜，costume.py 处理蝴蝶结、袖口和裙摆。挥手路径在 animate.py，后空翻路径在 source/jump.js。
- 动作避让已写入 GLB。模型外的弹簧跟随由 model/dynamics.mjs 实现，适用于后发、两侧发梢和呆毛。使用 Three.js 时传入命名空间 T 与加载后的 scene，创建 hairDynamics(T, scene)。每帧依次调用 restore()、mixer.update(dt)、step(dt)，时间单位为秒。跳帧或切换动作前调用 reset()。夜景由试镜页按初始材质颜色叠加环境色，默认 GLB 保持日间色。
- check-motion.mjs 在 24、30 和 60 fps 下检查角度上限与姿态还原。contact.py 在 30 fps 下对挥手 121 帧、后空翻 97 帧分别检查原动作和发梢跟随，检测左右袖、掌与同侧主要发束和后发网格的三角形相交。contacts.json 与 mobile-contacts.json 中空对象代表所测组合无相交。检测不含手指、描边、所有发束间的自相交或帧间插值，不提供任意动作的实时碰撞求解。

Q5.3 调整后发的双侧弧线、反卷细束、云饰位置和发束明暗。挥手和后空翻的发尾随动烘焙在两个精度的 GLB 内。夜跑镜头另用 model/wind-hair.mjs 的 windHair(T, scene) 替换后发，step(t, fast, sway, follow) 接收从镜头开始计的秒数、动漫冲刺开关和两级发骨偏移（弧度）。该镜头在 2.32 秒开始扬发。离开镜头调用 restore()，卸载模型时调用 dispose()。
