#!/usr/bin/env bash
# 改完以后发布：bash tools/publish.sh "改了什么"
# 先在自己电脑上查证件和密钥、生成、快速检查（几秒），都通过才推到 main。
set -euo pipefail
cd "$(dirname "$0")/.."
[ -n "${1:-}" ] || { echo '用法：bash tools/publish.sh "改了什么"'; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo "不在 main 分支，没有发布"; exit 1; }
git fetch -q origin +refs/heads/main:refs/remotes/origin/main
git merge -q --ff-only origin/main || { echo "和 GitHub 上的版本对不上，要先合并，没有发布"; exit 1; }
node tools/guard.js
bash tools/build.sh
node tools/check.js dist
# Pages 由 Actions 发布时不用再往根目录放网页；查不到就当作还由分支发布
mode=$(gh api 'repos/{owner}/{repo}/pages' --jq .build_type 2>/dev/null) || mode=legacy
if [ "$mode" = workflow ]; then echo "由 GitHub Actions 发布"; else node tools/root.js copy; fi
git add -A
node tools/guard.js
if ! git diff --cached --quiet; then git commit -qm "$1"
elif [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then echo "没有改动"; exit 0; fi
git push -q origin main
echo "已推送 $(git rev-parse --short HEAD)，一两分钟后线上更新"
