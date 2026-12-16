# 小云 3D 资产

- 唯一维护入口为 YunYouJun/yun 的 models/xiaoyun。建模、配色、动作和导出工具改在 authoring/。下游通过 sync.mjs 生成正式版清单和拉取脚本，禁止在下游独立修订副本。
- asset.json 指定正式版，candidate.json 指定候选版。使用者按清单固定版本和 SHA-256。候选版通过校验后仍需明确批准才能切换正式版。
- 可复用 GLB 与不可替代的建模输入放在 assets/，通过 Git LFS 保存。新版本使用新文件名。先提交 LFS 指针，再以该提交的完整 SHA 固定清单中的 yun 回源地址。缓存、软链、可重建 Blender 文件、离线试镜和临时输出留在 Git 外。
- 提交前运行 node --test models/xiaoyun/*.test.mjs。变更建模输入后重建并检查动画、接触报告和两个精度的模型。下游升级时运行 sync.mjs 并用 --check 比对。
