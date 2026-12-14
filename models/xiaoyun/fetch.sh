#!/bin/sh
set -eu

dest=${1:-public/models}
mkdir -p "$dest"
target="$dest/xiaoyun-q5-meshopt.glb"
expected=59d38d89b4a91a809b1442ca375218b44f3f08a8cb727cf633731439442c0e44
source_url=https://raw.githubusercontent.com/YunLeFun/home/6dcecf8ed1a4db09309763a25a25561387d67404/public/scene/xiaoyun.glb

verify() {
  actual=$(shasum -a 256 "$1") || return 1
  [ "${actual%% *}" = "$expected" ]
}

if [ -e "$target" ]; then
  verify "$target" || { echo "Existing file differs, keeping $target" >&2; exit 1; }
else
  tmp=$(mktemp "$dest/.xiaoyun.XXXXXX")
  trap 'rm -f "$tmp"' EXIT
  curl -fsSL --retry 2 "$source_url" -o "$tmp"
  verify "$tmp" || { echo "SHA-256 mismatch" >&2; exit 1; }
  chmod 644 "$tmp"
  ln "$tmp" "$target"
fi
printf '%s\n' "$target"
