#!/bin/zsh
set -eu
base=${0:A:h:h}
src="$base/model"
fx="$base/source"
yun=${base:h:h:h}
m="$base/../assets"
h="${HOME_REPO:-${yun:h:h}/YunLeFun/home}"
b="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
export ESBUILD="${ESBUILD:-esbuild}"
(cd "$m" && shasum -a 256 -c - <<'SUMS'
94c8b15892cc2b971af4975bb7263d205c0bed327f0eb325d372a915d54d7fae  01-Turnaround.png
59d38d89b4a91a809b1442ca375218b44f3f08a8cb727cf633731439442c0e44  xiaoyun-q5-meshopt.glb
SUMS
)
v=$(mktemp -d "${XIAOYUN_OUTPUT:-$HOME/Movies}/Xiaoyun-Q5.2.XXXXXXXX")
w=$(mktemp -d "${TMPDIR:-/tmp}/yun-anim.XXXXXXXX")
trap 'rm -rf -- "$w"' EXIT
printf '本次输出 %s\n' "$v"
mkdir "$w/check" "$w/model" "$w/views"
cp "$m/01-Turnaround.png" "$v/"
npm install --no-fund --no-audit --ignore-scripts --prefer-offline --prefix "$w" meshoptimizer@1.1.1 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 gltf-validator@2.0.0-dev.3.10
set -e
cp "$src/portable.mjs" "$w/"
"$b" -b --factory-startup -t 5 --python-exit-code 1 -P "$src/build.py" -- "$w/model" >"$w/build.log" 2>&1 || { tail -24 "$w/build.log"; exit 1; }
node "$w/portable.mjs" "$w/model/Yun-Q5.2.glb" "$v"
ln -sf "$v/Yun-Q5.2.glb" "$w/views/Yun-Q5.2.glb"
node "$src/proofs.mjs" "$w/views" "$h" "$m" --stills

cp "$w/views"/*.png "$v/"
"$b" -b "$w/model/Yun-Q5.2.blend" -t 4 --python-exit-code 1 -P "$src/guides.py" -- "$m/01-Turnaround.png" "$w/base.blend"
cp "$v/Yun-Q5.2.glb" "$w/neutral.glb"
set -e
mkdir -p "$w/rig"
cp "$src/bake.mjs" "$w"
cp "$fx/jump.js" "$w/jump.mjs"
echo 'export { makeJump }' >> "$w/jump.mjs"
node "$w/bake.mjs" "$w/rig" "$h" "$w/neutral.glb"
"$b" -b "$w/base.blend" -t 3 --python-exit-code 1 -P "$src/action.py" -- "$w/rig" >"$w/bake.log" 2>&1; tail -12 "$w/bake.log"
set -e
"$b" -b "$w/rig/Yun-Q5.2.blend" -t 3 --python-exit-code 1 -P "$src/audit.py" -- "$w/rig" >"$w/rigtest.log" 2>&1
"$b" -b "$w/rig/Yun-Q5.2.blend" -t 3 --python-exit-code 1 -P "$src/hands.py" -- "$w/rig/hand-poses.json" >>"$w/rigtest.log" 2>&1
node "$src/mapping.mjs" "$w/rig"
node "$src/check-hands.mjs" "$w/rig" "$h"
cp "$w/rig/"{action-check.json,validate.json,rig.json,hand-poses.json,humanoid-map.json,Yun-Q5.2.blend} "$v/"
cp "$w/rig/Yun-Q5.2.glb" "$v/.ready.glb"
mv "$v/.ready.glb" "$v/Yun-Q5.2.glb"
cp "$src/pack.mjs" "$w/"
node "$w/pack.mjs" "$v/Yun-Q5.2.glb" "$v/Yun-Q5.2-meshopt.glb" "$h" > "$v/full.json"
node "$src/check-motion.mjs" "$h" "$v/Yun-Q5.2-meshopt.glb" "$w/delta.json"
"$b" -b "$v/Yun-Q5.2.blend" -t 5 --python-exit-code 1 -P "$src/contact.py" -- "$v/contacts.json" "$w/delta.json"
mkdir "$w/lite" "$w/liteRig"
"$b" -b --factory-startup -t 5 --python-exit-code 1 -P "$src/build.py" -- "$w/lite" --mobile >"$w/mobile.log" 2>&1 || { tail -24 "$w/mobile.log"; exit 1; }
node "$w/portable.mjs" "$w/lite/Yun-Q5.2.glb" "$w/lite"
node "$w/bake.mjs" "$w/liteRig" "$h" "$w/lite/Yun-Q5.2.glb"
node "$w/pack.mjs" "$w/liteRig/Yun-Q5.2.glb" "$v/Yun-Q5.2-mobile.glb" "$h" > "$v/mobile.json"
node "$src/check-motion.mjs" "$h" "$v/Yun-Q5.2-mobile.glb" "$w/lite-delta.json"
cp "$w/liteRig/validate.json" "$v/mobile-validate.json"
cp "$w/liteRig/action-check.json" "$v/mobile-action.json"
"$b" -b "$w/lite/Yun-Q5.2.blend" -t 3 --python-exit-code 1 -P "$src/guides.py" -- "$m/01-Turnaround.png" "$w/litebase.blend"
"$b" -b "$w/litebase.blend" -t 3 --python-exit-code 1 -P "$src/action.py" -- "$w/liteRig"
"$b" -b "$w/liteRig/Yun-Q5.2.blend" -t 5 --python-exit-code 1 -P "$src/contact.py" -- "$v/mobile-contacts.json" "$w/lite-delta.json"
set -e
node "$src/package.mjs" "$v" "$h" "$m" "$yun"
node "$src/check.mjs" "$v" "$h" "$w"
cp "$w/ui-1320-night.png" "$v/08-Night.png"
cp "$w/ui-390-start.png" "$v/09-Mobile.png"
(cd "$v"; shasum -a 256 *.glb *.blend *.html > SHA256SUMS)
