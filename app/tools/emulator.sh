#!/usr/bin/env bash
# เปิด Android emulator บน GitHub Actions (Ubuntu มี KVM) แล้วรอจนพร้อมใช้ · [SCREEN=720x1600@320] emulator.sh <api> <default|google_apis>
set -euo pipefail
API=$1 TAG=$2
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules >/dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
SDK=$ANDROID_HOME/cmdline-tools/latest/bin IMG="system-images;android-$API;$TAG;x86_64"
export ANDROID_AVD_HOME=$HOME/.android/avd # เครื่องของ GitHub ตั้ง XDG_CONFIG_HOME ไว้ ถ้าไม่บอก avdmanager กับ emulator จะมองคนละที่
mkdir -p "$ANDROID_AVD_HOME"
(yes || true) 2>/dev/null | "$SDK/sdkmanager" --install platform-tools emulator "$IMG" > "$RUNNER_TEMP/sdk.log" 2>&1 || { tail -20 "$RUNNER_TEMP/sdk.log"; exit 1; }
echo no | "$SDK/avdmanager" create avd --force -n kyber -k "$IMG" > "$RUNNER_TEMP/sdk.log" 2>&1 || { tail -20 "$RUNNER_TEMP/sdk.log"; exit 1; }
# จอ 360x800dp ของมือถือราคากลาง ๆ · เครื่องของ GitHub ไม่มีการ์ดจอ CPU ต้องวาดทุกพิกเซลเอง 360x800@160 จึงมีเนื้อหาเท่ากันแต่เหลือเวลาให้วัดงานของแอปจริง
IFS='x@' read -r W H D <<<"${SCREEN:-720x1600@320}"
cat >> "$ANDROID_AVD_HOME/kyber.avd/config.ini" <<INI
hw.lcd.width=$W
hw.lcd.height=$H
hw.lcd.density=$D
hw.ramSize=4096
hw.cpu.ncore=4
hw.keyboard=yes
disk.dataPartition.size=6G
INI
export PATH=$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH
LOG=$RUNNER_TEMP/emulator.log
if [ "${GPU:-}" = host ]; then # ใช้ OpenGL แบบซอฟต์แวร์ของ Linux (Mesa) แทนตัวที่มากับ emulator ซึ่งล้มเมื่อวาดหน้าเว็บของเรา
  sudo apt-get update -qq && sudo apt-get install -y -qq xvfb libgl1-mesa-dri libegl1 libgles2 libglx-mesa0 > /dev/null
  nohup Xvfb :99 -screen 0 1280x1800x24 +extension GLX > "$RUNNER_TEMP/xvfb.log" 2>&1 &
  export DISPLAY=:99 LIBGL_ALWAYS_SOFTWARE=1; sleep 2
fi
start() { nohup emulator -avd kyber -no-window -gpu "${GPU:-swiftshader_indirect}" -noaudio -no-boot-anim -no-snapshot -camera-back none -camera-front none "$@" >> "$LOG" 2>&1 & PID=$!; }
ready() { timeout "$1" bash -c 'until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 2; done'; }
up=
if [ "$API" -ge 26 ]; then start -feature -Vulkan "${@:3}"; ready 300 && up=1
else # ระบบเก่าบูตกับแกน CPU และ RAM ของเครื่องปัจจุบันไม่ขึ้นเสมอไป: ลองทีละแบบ และเก็บเหตุผลไว้ใน log
  for TRY in "2 2048" "1 1536" "4 4096"; do
    read -r CORES RAM <<<"$TRY"; echo "== ลอง $CORES แกน RAM $RAM" | tee -a "$LOG"
    start -cores "$CORES" -memory "$RAM" -wipe-data "${@:3}"
    if ready 330; then up=1; break; fi
    { echo "-- ยังไม่ขึ้น: $(adb devices | tail -n +2 | tr '\n' ' ') boot=$(timeout 5 adb shell getprop init.svc.bootanim 2>&1 | tr -d '\r')"; timeout 20 adb logcat -d 2>/dev/null | grep -E ' [EF] |boot|Boot|FATAL' | tail -60; } | tee -a "$LOG"
    kill "$PID" 2>/dev/null || true; sleep 5; kill -9 "$PID" 2>/dev/null || true; adb kill-server || true
  done
fi
[ -n "$up" ] || { tail -30 "$LOG"; exit 1; }
adb shell svc power stayon true
adb shell input keyevent 82
adb shell settings put secure immersive_mode_confirmations confirmed
echo "API $(adb shell getprop ro.build.version.sdk) · $(adb shell wm size | tr '\n' ' ')· $(adb shell nproc) คอร์"
