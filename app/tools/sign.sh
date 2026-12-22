#!/usr/bin/env bash
# เซ็น APK ด้วยกุญแจเดิมของแอป · sign.sh <โฟลเดอร์ APK ที่ build แล้ว> <โฟลเดอร์ผล>
# ตรวจก่อนเซ็น: ต้องไม่ debuggable · ตรวจหลังเซ็น: ใบรับรองต้องตรงกับแอปที่ลูกค้าใช้อยู่ ไม่งั้นติดตั้งทับไม่ได้ · ไม่พิมพ์ค่า secret
set -euo pipefail
IN=$1 OUT=$2
# SHA-256 ของใบรับรองในแอปปัจจุบัน (ข้อมูลสาธารณะ อ่านได้จาก APK) ต้องตรงกับ astracode/src/appauth.js ที่ออก /.well-known/assetlinks.json
CERT=514adbe6a0b3ce131ce71e9f97c73091dd6832a883d3490ac29ba5bfd5e1e949
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
[ -n "${KEYSTORE_B64:-}" ] || { echo "::error::ANDROID_KEYSTORE_B64 is not set"; exit 1; }
KS=$(mktemp) && trap 'rm -f "$KS"' EXIT
printf %s "$KEYSTORE_B64" | tr -d ' \n\r' | base64 -d > "$KS" || { echo "::error::ANDROID_KEYSTORE_B64 is not valid base64"; exit 1; }
mkdir -p "$OUT"
for apk in "$IN"/unsigned-*/app-release.apk; do
  abi=$(basename "$(dirname "$apk")"); abi=${abi#unsigned-}
  # อ่านผลทั้งหมดก่อนแล้วค่อยค้น (pipe ที่ปิดก่อนจะทำให้ผลตรวจเพี้ยน)
  info=$("$BT/aapt2" dump badging "$apk")
  if grep -q application-debuggable <<<"$info"; then echo "::error::$abi is debuggable: refusing to sign it with the real key"; exit 1; fi
  "$BT/zipalign" -f -P 16 4 "$apk" "$OUT/Kyber-$abi.apk"
  "$BT/apksigner" sign --ks "$KS" --ks-pass env:KS_PASS --ks-key-alias "$KEY_ALIAS" --key-pass env:KEY_PASS "$OUT/Kyber-$abi.apk"
  rm -f "$OUT/Kyber-$abi.apk.idsig"
  got=$("$BT/apksigner" verify --print-certs "$OUT/Kyber-$abi.apk" | sed -n 's/^.*certificate SHA-256 digest: //p' | sort -u)
  [ "$got" = "$CERT" ] || { echo "::error::$abi is signed by another certificate"; exit 1; }
  echo "$abi: $(sed -n "s/^package: .*versionCode='\([0-9]*\)'.*/versionCode \1/p" <<<"$info") · $(( $(stat -c%s "$OUT/Kyber-$abi.apk") / 1000000 )) MB · ใบรับรองตรงกับแอปเดิม" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
done
