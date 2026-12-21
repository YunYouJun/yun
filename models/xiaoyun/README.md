# 小云 3D 模型

本目录是小云 3D 模型的唯一事实源。[建模源码](./authoring)负责造型、动作与导出。[正式版清单](./asset.json)指定 Q5 Meshopt，[候选版清单](./candidate.json)指定 Q5.3 标准版和轻量版。两版均保留骨架、表情、发夹和 Hello、Backflip 动作。

[模型与三视图](./assets)通过 Git LFS 管理。Git 中的版本清单决定采用哪一份文件。Home 和其他项目按清单获取只读副本，COS、CDN 和本机缓存负责分发。发布新候选版时先以新文件名提交模型，再将清单的 origin 固定到该提交，核验通过后单独决定是否升级正式版。

## 本地复用

在 yun 根目录使用 Node.js 22+。首次联网拉取需 curl。默认复制，使用软链或硬链接可共享同一份只读缓存。命令输出目标路径，追加 `--json` 可读取版本、SHA-256 和字节数。

```sh
# 本地开发用软链，勿提交或随包发布
node models/xiaoyun/fetch.mjs ../my-app/public/models --link

# 构建目录使用普通文件，同一文件系统优先硬链接，跨盘自动复制
node models/xiaoyun/fetch.mjs ../other-app/public/models --shared

# 沿用旧入口，导出独立文件
sh models/xiaoyun/fetch.sh ../export/public/models

# 从 yun 的 LFS 工作区取回模型，也可以直接跳过 git lfs pull 由工具联网下载
git lfs pull --include="models/xiaoyun/assets/*"
node models/xiaoyun/fetch.mjs models/xiaoyun/local --candidate --link
node models/xiaoyun/fetch.mjs models/xiaoyun/local --candidate --mobile --link
```

缓存位于 `~/.cache/yun-assets/<sha256>/`，可用 `YUN_ASSET_CACHE` 设置根目录。每次核对字节数和 SHA-256。同名文件不一致时保留文件并报错。缓存不可作为唯一备份，请保留原始工程。软链依赖本机缓存，勿原地编辑链接目标。不同版本应换用新版本名。

## COS 与 CDN

将 `YUN_ASSET_CDN` 设置为只读 HTTPS 前缀。未命中本地缓存时，优先拉取以下对象，失败后尝试清单中固定的 origin。未配置 CDN 时直接回源。工具不上传文件，不需要云密钥。回源地址固定到 yun 的 Git LFS 文件版本。频繁下载时建议配置 CDN。

```text
<YUN_ASSET_CDN>/<sha256>/xiaoyun-<version>.glb
```

## 跨仓库构建

Home 独立构建，只同步正式版清单和拉取脚本。每次采用新版本时，从 yun 根目录运行以下命令。目标目录中的 asset.json 和 fetch.mjs 由同步命令管理，不在下游修改。

```sh
node models/xiaoyun/sync.mjs ../../YunLeFun/home/scripts/xiaoyun
node models/xiaoyun/sync.mjs ../../YunLeFun/home/scripts/xiaoyun --check
node --test models/xiaoyun/*.test.mjs
```

同步后在 Home 运行 `pnpm scene:assets`。开发、测试和构建入口也会自动准备文件。其他项目可按同样方式指定独立目录并执行其中的 fetch.mjs。Studio 的生产记录继续使用 assetId 和 SHA-256，二进制留在媒体存储中。

## 建模

在 yun 根目录执行 `zsh models/xiaoyun/authoring/source/rebuild.zsh` 可在 Movies 生成独立的 Q5.3 工程和离线试镜。使用 Blender 5.3、Chrome、Node、esbuild、已安装依赖的 Home 工程。通过 HOME_REPO、BLENDER、ESBUILD 和 XIAOYUN_OUTPUT 可覆盖路径。重建前运行上面的 git lfs pull，脚本会校验 assets 下的三视图与 Q5 压缩版。构建不会自动改变正式或候选版本。

## 在 Three.js 中使用

以下代码使用 Three.js r187 和支持 EXT_meshopt_compression 的加载器。安装 three，将正式版放在 public/models 下。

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

每个精度的字节数与 SHA-256 均以对应清单为准。自动检查会核对清单、当前 LFS 指针和 origin 固定提交中的指针。使用 `--offline` 可限定读取本地文件，使用 `--from FILE` 可以从已下载的模型导入缓存。使用 `--check` 可核对下游副本与当前 yun 工作区是否一致。

## 署名

小云 Xiaoyun · 原设 [Ai_Floverse](https://twitter.com/Ai_Floverse) · YunYouJun · Q5、Q5.2 与 Q5.3 改编及 Meshopt 无损压缩。遵循 [CC BY-NC-SA 4.0](../../CC-BY-NC-SA-4.0)，请保留署名、注明修改、仅作非商业使用，并以相同许可分享改编作品。
