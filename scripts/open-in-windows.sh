#!/usr/bin/env bash
# Open a URL in the Windows default browser from WSL (Kai, 2026-11-27: "always open browsers on Windows rather
# than ... inside WSL"). Pages for Kai or Jack open here; the WSL Chrome (scripts/flow-chrome.sh) is only for
# automation (Flow, Suno, Playwright checks), because its debug port must be reachable from WSL.
#   scripts/open-in-windows.sh http://localhost:8765/t/karen/story/
set -euo pipefail
url="${1:?usage: open-in-windows.sh <url>}"
case "$url" in http://*|https://*) ;; *) echo "only http(s) URLs: $url" >&2; exit 1 ;; esac
# A long session can outlive the terminal it started in; its WSL_INTEROP socket (the link WSL uses to start
# Windows programs) then vanishes and every launch fails with "UtilAcceptVsock: accept4 failed 110"
# (2026-12-04). Fall back to the newest socket that still answers.
if [ ! -S "${WSL_INTEROP:-}" ] || ! timeout 5 /mnt/c/Windows/System32/cmd.exe /c ver >/dev/null 2>&1; then
  for s in $(ls -t /run/WSL/*_interop 2>/dev/null); do
    if WSL_INTEROP="$s" timeout 5 /mnt/c/Windows/System32/cmd.exe /c ver >/dev/null 2>&1; then export WSL_INTEROP="$s"; break; fi
  done
fi
if command -v wslview >/dev/null 2>&1; then exec wslview "$url"; fi
# rundll32 hands the URL to the default browser without cmd.exe re-parsing & or ^ in it
exec /mnt/c/Windows/System32/rundll32.exe url.dll,FileProtocolHandler "$url"
