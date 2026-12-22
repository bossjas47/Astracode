#!/usr/bin/env bash
# เปิดแอปบน iOS Simulator แล้วเก็บภาพหน้าทดสอบ · simulator.sh <Kyber.app> <โฟลเดอร์ภาพ>
set -euo pipefail
APP=$1 OUT=$2 ID=dev.hypatir.kyber
mkdir -p "$OUT"
DEV=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")).devices;const a=Object.entries(d).filter(([k])=>k.includes("iOS")).sort((x,y)=>x[0].localeCompare(y[0],"en",{numeric:true})).flatMap(([,v])=>v).filter(x=>/^iPhone/.test(x.name));console.log(a.at(-1).udid)')
xcrun simctl boot "$DEV" || true
xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl install "$DEV" "$APP"
xcrun simctl launch "$DEV" $ID
sleep 15; xcrun simctl io "$DEV" screenshot "$OUT/ios-stream.png"
sleep 25; xcrun simctl io "$DEV" screenshot "$OUT/ios-done.png"
# แอปที่ล้มจะไม่อยู่ในรายการโปรเซส
running=$(xcrun simctl spawn "$DEV" launchctl list)
grep -q "$ID" <<<"$running" || { echo "::error::The app is not running on the Simulator"; exit 1; }
xcrun simctl list devices booted
