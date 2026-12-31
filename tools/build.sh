#!/usr/bin/env bash
# 生成网站：dist/ 是要发布的，preview/ 是单文件预览（不发布）。电脑上和 CI 上用同一条命令。
set -euo pipefail
cd "$(dirname "$0")/.."
# 工具没装或版本不对时才安装
node tools/deps.js || npm ci --ignore-scripts --no-audit --no-fund
fits() { "$1" - <<'P' 2>/dev/null
import re,sys,importlib.metadata as m
sys.exit(sys.version_info<(3,11) or any(m.version(n)!=v for n,v in re.findall(r'^([\w-]+)==([\w.]+)',open('requirements.txt',encoding='utf8').read(),re.M)))
P
}
py=python3
if ! fits python3; then
  py=.venv/bin/python
  if ! fits $py; then
    rm -rf .venv; python3 -m venv .venv
    $py -m pip install -q --disable-pip-version-check --require-hashes --only-binary :all: -r requirements.txt
  fi
fi
# 分网址版本只给 tests/pages.mjs 用
if [ "${1:-}" = --split ]; then PYTHONDONTWRITEBYTECODE=1 $py build.py --split; exit; fi
rm -rf dist preview
PYTHONDONTWRITEBYTECODE=1 $py build.py --preview
if [ -f dist/preview.html ]; then mkdir -p preview; mv dist/preview.html preview/; fi
[ -f dist/index.html ] || { echo "没有生成 dist/index.html"; exit 1; }
# 其他任务单独放在根目录、自成一套的网页，原样一起发布，不进导航
for d in quote; do if [ -d "$d" ]; then cp -r "$d" dist/; fi; done
