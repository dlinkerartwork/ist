#!/usr/bin/env bash
set -euo pipefail
# Scan without executing, altering, or publishing the installer. Fail on engine or extraction errors.
file="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
test -f "$file"
sha256sum "$file"
clamscan --version
# Scan the archive itself and unpack the NSIS payload independently.
scan() {
  # Large global-geography installer: allow up to 15 minutes per input file.
  # Do not suppress limit alerts or treat any nonzero exit as clean.
  clamscan --max-scantime=900000 --infected --recursive --max-filesize=1500M --max-scansize=2000M --max-recursion=30 --max-files=50000 --alert-exceeds-max=yes "$@"
}
scan "$file"
7z x -y "-o$work/installer" "$file" >/dev/null
mapfile -d '' archives < <(find "$work/installer" -type f -name 'app-*.7z' -print0)
test "${#archives[@]}" -gt 0
for archive in "${archives[@]}"; do
  sub="$(mktemp -d "$work/payload.XXXXXX")"
  7z x -y "-o$sub" "$archive" >/dev/null
  test -n "$(find "$sub" -type f -name '*.exe' -print -quit)"
  scan "$sub"
done
scan "$work/installer"
echo 'Installer and extracted application: no ClamAV detection; not a safety certification.'
