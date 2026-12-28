#!/usr/bin/env bash
set -euo pipefail
mkdir -p native-validation-output
PKG=com.dlinkerartwork.ist
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS
adb shell appops set "$PKG" SCHEDULE_EXACT_ALARM allow
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell am instrument -w -r "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee native-validation-output/instrumentation.txt
grep -Eq 'OK \(5 tests\)' native-validation-output/instrumentation.txt
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity"
for i in $(seq 1 45); do
  adb logcat -d -s ISTSmoke:I > native-validation-output/webview.txt
  if grep -q 'Shared engine ready' native-validation-output/webview.txt; then break; fi
  sleep 1
done
grep -q 'Shared engine ready' native-validation-output/webview.txt
adb shell dumpsys appwidget > native-validation-output/appwidget.txt
grep -q 'com.dlinkerartwork.ist.*IstWidget' native-validation-output/appwidget.txt
adb exec-out screencap -p > native-validation-output/main-screen.png
adb shell dumpsys meminfo "$PKG" > native-validation-output/memory.txt
adb logcat -d -t 2000 > native-validation-output/logcat.txt
echo 'Native instrumentation, WebView startup, and widget registration PASS'
