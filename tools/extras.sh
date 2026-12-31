#!/usr/bin/env bash
# 其他任务单独放在根目录、自成一套的网页（报价计算工具），原样放进 dist/ 一起发布。
# 在官网自己的检查之后运行，不参加官网的大小和链接检查。
set -euo pipefail
cd "$(dirname "$0")/.."
for d in quote; do if [ -d "$d" ]; then cp -r "$d" dist/; fi; done
