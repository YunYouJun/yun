# 小云 3D 模型 · Q5

[下载 GLB](https://raw.githubusercontent.com/YunLeFun/home/6dcecf8ed1a4db09309763a25a25561387d67404/public/scene/xiaoyun.glb) · [查看 Home 中的实现](https://github.com/YunLeFun/home/blob/6dcecf8/utils/scene3d/resident.ts)

这是 [云之彼端](https://home.yunle.fun/) 使用的小云模型。文件内含骨骼、表情、发夹和两段动画 `Hello`、`Backflip`。使用 `EXT_meshopt_compression` 无损压缩，保留原精度和面数。请使用支持该扩展的加载器。

## 在 Three.js 中使用

模型由 YunLeFun/home 维护，yun 只保存版本入口和示例。在 yun 仓库根目录执行下列命令，将指定版本下载至目标项目并校验 SHA-256。脚本需要 curl 和 shasum，遇到同名不同内容的文件会退出。

```sh
sh models/xiaoyun/fetch.sh ../my-app/public/models
```

也可以手动下载并另存为 `public/models/xiaoyun-q5-meshopt.glb`。在目标项目安装 `three`。下面的函数接收已有场景，返回一个逐帧更新动画的函数。示例使用 Three.js r187。

```js
import { AnimationMixer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function addXiaoyun(scene) {
  const { scene: model, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('/models/xiaoyun-q5-meshopt.glb')

  for (const name of ['Home', 'Original', 'Star']) {
    const clip = model.getObjectByName(`Clip_${name}`)
    clip.visible = name === 'Original'
    clip.scale.setScalar(1)
  }

  scene.add(model)
  const mixer = new AnimationMixer(model)
  mixer.clipAction(animations.find(clip => clip.name === 'Hello')).play()
  return deltaSeconds => mixer.update(deltaSeconds)
}
```

在渲染循环中传入距上一帧的秒数。发夹可以换成 `Home`、`Star` 或全部隐藏。脸部网格 `Expression` 支持 `blinkLeft`、`blinkRight` 等表情。卡通着色与描边使用 `KHR_materials_unlit`，夜景可参考 Home 的 `setLighting`，基于初始颜色调整色调。

## 版本校验

建议项目固定提交版本或将文件随应用发布。以下 SHA-256 可用 `shasum -a 256` 核对。

| 版本 | 字节 | SHA-256 |
| --- | ---: | --- |
| Q5 Meshopt | 4,180,704 | `59d38d89b4a91a809b1442ca375218b44f3f08a8cb727cf633731439442c0e44` |
| [Q5 压缩前 GLB](https://github.com/YunLeFun/home/blob/fc536d79b9bd1a756412f9f4e6504fd713ee7a89/public/scene/xiaoyun.glb) | 8,128,364 | `9a98307f3f28d227539505e7f0814edf21468940c5b5122936146de175fd6d14` |

## 署名

小云 Xiaoyun · 原设 [Ai_Floverse](https://twitter.com/Ai_Floverse) · YunYouJun · Q5 改编及 Meshopt 无损压缩。遵循 [CC BY-NC-SA 4.0](../../CC-BY-NC-SA-4.0)，请保留署名、注明修改、仅作非商业使用，并以相同许可分享改编作品。
