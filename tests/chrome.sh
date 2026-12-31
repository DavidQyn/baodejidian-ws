#!/bin/sh
# 云端电脑上的 Chrome：保留沙箱
exec /opt/pw-browsers/keep-sandbox-on /opt/pw-browsers/chromium_headless_shell "$@"
