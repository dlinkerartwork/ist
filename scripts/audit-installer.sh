#!/usr/bin/env bash
set -euo pipefail
# Scan without executing, altering, or publishing the installer.
file="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
test -f "$file"
sha256sum "$file"
clamscan --version
# ClamAV >= 1.2 supports cumulative scan budgets above 4 GiB.
# The per-file size remains below ClamAV's internal 2 GiB file limit.
# All layers must pass; a limit alert or scanner error is never waived.
failed=0
scan() {
  local stage="$1" rc=0
  shift
  echo "=== Full recursive scan: $stage (10 GiB cumulative, 1800 s per input) ==="
  clamscan --max-scantime=1800000 --infected --recursive --max-filesize=1500M --max-scansize=10G --max-recursion=30 --max-files=50000 --alert-exceeds-max=yes "$@" || rc=$?
  echo "=== $stage exit code: $rc ==="
  if (( rc != 0 )); then
    if (( failed == 0 || rc > failed )); then failed="$rc"; fi
  fi
}
# Independently inspect extracted payload even when a container scan reaches a limit.
# This collects diagnostic evidence, not a fallback that overrides the original result.
scan "original installer" "$file"
7z x -y "-o$work/installer" "$file"
mapfile -d '' archives < <(find "$work/installer" -type f -name 'app-*.7z' -print0)
test "${#archives[@]}" -gt 0
for archive in "${archives[@]}"; do
  sub="$(mktemp -d "$work/payload.XXXXXX")"
  7z x -y "-o$sub" "$archive"
  test -n "$(find "$sub" -type f -name '*.exe' -print -quit)"
  scan "unpacked application: $(basename "$archive")" "$sub"
done
scan "extracted installer contents" "$work/installer"
if (( failed != 0 )); then
  echo 'One or more required scans failed or were incomplete; signing remains blocked.'
  exit "$failed"
fi
echo 'Installer and extracted application: no ClamAV detection; not a safety certification.'
