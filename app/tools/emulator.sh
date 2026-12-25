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
nohup emulator -avd kyber -no-window -gpu swiftshader_indirect -feature -Vulkan -noaudio -no-boot-anim -no-snapshot -camera-back none -camera-front none "${@:3}" > "$RUNNER_TEMP/emulator.log" 2>&1 &
ready() { timeout 240 adb wait-for-device && timeout 240 bash -c 'until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 2; done'; }
ready || { tail -30 "$RUNNER_TEMP/emulator.log"; exit 1; }
adb shell svc power stayon true
adb shell input keyevent 82
adb shell settings put secure immersive_mode_confirmations confirmed
echo "API $(adb shell getprop ro.build.version.sdk) · $(adb shell wm size | tr '\n' ' ')· $(adb shell nproc) คอร์"
