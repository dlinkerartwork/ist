#!/usr/bin/env bash
set -euo pipefail
# Mock the scanner/extractor only to test the orchestration; not a malware test.
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/bin"
export TEST_TRACE="$tmp/trace"
cat > "$tmp/bin/clamscan" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == --version ]]; then echo mock; exit 0; fi
[[ " $* " == *" --max-scantime=1800000 "* ]]
[[ " $* " == *" --max-scansize=10G "* ]]
[[ " $* " == *" --max-filesize=1500M "* ]]
[[ " $* " == *" --alert-exceeds-max=yes "* ]]
echo scan >> "$TEST_TRACE"
n="$(grep -c '^scan$' "$TEST_TRACE")"
if [[ "$n" == "$FAIL_AT" ]]; then
  if [[ "$FAIL_CODE" == 1 ]]; then echo 'Heuristics.Limits.Exceeded.MaxScanSize FOUND'; fi
  exit "$FAIL_CODE"
fi
EOF
cat > "$tmp/bin/7z" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
echo extract >> "$TEST_TRACE"
for a in "$@"; do
 if [[ "$a" == -o* ]]; then dest="${a#-o}"; fi
done
mkdir -p "$dest"
if [[ "$*" == *app-64.7z ]]; then touch "$dest/IST Clock.exe"; else touch "$dest/app-64.7z"; fi
EOF
chmod +x "$tmp/bin/"*
export PATH="$tmp/bin:$PATH"
touch "$tmp/installer.exe"
check(){
  local fail_at="$1" expected="$2" count="$3" rc=0
  export FAIL_AT="$fail_at" FAIL_CODE="$expected"
  : > "$TEST_TRACE"
  bash "$root/scripts/audit-installer.sh" "$tmp/installer.exe" > "$tmp/log" 2>&1 || rc=$?
  [[ "$rc" == "$expected" ]]
  [[ "$(grep -c '^scan$' "$TEST_TRACE")" == "$count" ]]
  if [[ "$expected" != 0 ]]; then
    ! grep -q 'no ClamAV detection' "$tmp/log"
  fi
}
check 0 0 3
check 1 1 3
check 2 1 3
check 3 2 3
echo 'Audit orchestration: all layers scanned, limits and scanner errors still fail closed PASS (mock tools)'
