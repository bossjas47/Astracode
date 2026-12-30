#!/usr/bin/env bash
# ติดตั้ง/อัปเดต Kyber Box บน VPS (Ubuntu 22.04+ ที่ติดตั้ง Docker แล้ว) · รันซ้ำได้ = อัปเดตเป็นโค้ดล่าสุด
# ใช้: CF_TUNNEL_TOKEN=<token จาก Cloudflare Tunnel> bash install.sh   (ครั้งแรก · ครั้งต่อไปไม่ต้องใส่)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "ต้องรันด้วย root"; exit 1; }
command -v docker >/dev/null || { echo "ยังไม่มี Docker: curl -fsSL https://get.docker.com | sh"; exit 1; }

BASE=/srv/kyber SRC=/srv/kyber/src DATA=/srv/kyber/data
CAP=${CAP:-6} MEM_GB=${MEM_GB:-4} CPUS=${CPUS:-2} QUOTA_GB=${QUOTA_GB:-10}
mkdir -p "$BASE" "$DATA"; chmod 700 "$BASE"

echo "== 1/5 ดึงโค้ด"
BRANCH=${BRANCH:-main}
if [ -d "$SRC/.git" ]; then git -C "$SRC" fetch -q --depth 1 origin "$BRANCH" && git -C "$SRC" checkout -q -B "$BRANCH" FETCH_HEAD; else git clone -q --depth 1 -b "$BRANCH" https://github.com/bossjas47/Astracode "$SRC"; fi

echo "== 2/5 สร้าง image kyber-box (ครั้งแรก ~5-10 นาที)"
mkdir -p "$SRC/astracode/container/app"
# ไฟล์ของ Agent: รายชื่อเดียวกับที่ใช้สร้าง image บนคลาวด์ (บรรทัด F= ใน deploy.yml)
( cd "$SRC" && cp $(sed -n 's/^ *F="\(.*\)"$/\1/p' .github/workflows/deploy.yml) astracode/container/app/ && cp -r desktop/vskills astracode/container/app/ )
docker build -q -t kyber-box:latest "$SRC/astracode/container" >/dev/null

echo "== 3/5 เครือข่ายแยก + กฎ firewall ของเครื่องงาน"
docker network inspect kyber-net >/dev/null 2>&1 || docker network create -o com.docker.network.bridge.enable_icc=false -o com.docker.network.bridge.name=kyber0 kyber-net >/dev/null
cat > /usr/local/sbin/kyber-fw <<'EOF'
#!/bin/sh
# เครื่องงานของลูกค้า: ห้ามส่งอีเมลตรง (25) · ห้ามแตะ metadata ของผู้ให้บริการ · ห้ามเข้าเครือข่ายภายใน
iptables -N KYBER 2>/dev/null || iptables -F KYBER
iptables -A KYBER -p tcp --dport 25 -j REJECT
iptables -A KYBER -d 169.254.0.0/16 -j REJECT
iptables -A KYBER -d 10.0.0.0/8 -j REJECT
iptables -A KYBER -d 172.16.0.0/12 -j REJECT
iptables -A KYBER -d 192.168.0.0/16 -j REJECT
iptables -C DOCKER-USER -i kyber0 -j KYBER 2>/dev/null || iptables -I DOCKER-USER -i kyber0 -j KYBER
# เครื่องงานห้ามเปิดการเชื่อมต่อใหม่เข้าตัว VPS เอง (ssh, พอร์ตของบริการอื่น) · ตอบกลับคำขอที่ boxd ส่งเข้าไปยังผ่านได้
iptables -N KYBER-IN 2>/dev/null || iptables -F KYBER-IN
iptables -A KYBER-IN -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A KYBER-IN -j DROP
iptables -C INPUT -i kyber0 -j KYBER-IN 2>/dev/null || iptables -I INPUT -i kyber0 -j KYBER-IN
EOF
chmod 755 /usr/local/sbin/kyber-fw
cat > /etc/systemd/system/kyber-fw.service <<'EOF'
[Unit]
Description=Kyber Box firewall rules
After=docker.service
Requires=docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/kyber-fw
RemainAfterExit=yes
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload; systemctl enable -q kyber-fw; systemctl restart kyber-fw

# GVISOR=1: รันเครื่องงานใน gVisor (runsc) = root ในเครื่องงานไม่ได้คุยกับ kernel ของ VPS ตรง ๆ · จำค่าไว้ รันซ้ำไม่ต้องใส่
# ต้องเปิดก่อนให้ลูกค้าที่ไม่รู้จักใช้ Kyber Box · restart docker = เครื่องงานที่เปิดอยู่ถูกปิด (ไฟล์ยังอยู่)
if [ "${GVISOR:-}" = 1 ] && ! docker info 2>/dev/null | grep -q runsc; then
  echo "== ติดตั้ง gVisor (runsc)"
  curl -fsSL https://gvisor.dev/archive.key | gpg --dearmor --yes -o /usr/share/keyrings/gvisor-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main" > /etc/apt/sources.list.d/gvisor.list
  apt-get update -qq && apt-get install -y -qq runsc >/dev/null
  runsc install && systemctl restart docker && systemctl restart kyber-fw
fi
if docker info 2>/dev/null | grep -q runsc && [ "${GVISOR:-1}" != 0 ]; then echo runsc > "$BASE/runtime"; else rm -f "$BASE/runtime"; fi
RUNTIME=$(cat "$BASE/runtime" 2>/dev/null || true)
[ -n "$RUNTIME" ] && echo "เครื่องงานใช้ gVisor" || echo "เครื่องงานใช้ Docker ธรรมดา (ยังไม่ควรเปิดให้ลูกค้าทั่วไป · เปิด gVisor: GVISOR=1 bash install.sh)"

echo "== 4/5 ตัวจัดการเครื่อง (boxd)"
[ -s "$BASE/token" ] || { openssl rand -hex 32 > "$BASE/token"; chmod 600 "$BASE/token"; }
docker rm -f kyber-boxd >/dev/null 2>&1 || true
docker run -d --name kyber-boxd --restart unless-stopped --network host \
  -v /var/run/docker.sock:/var/run/docker.sock -v "$DATA:$DATA" -v "$SRC/astracode/vps:/app:ro" \
  -e BOX_TOKEN="$(cat "$BASE/token")" -e DATA="$DATA" -e CAP="$CAP" -e MEM_GB="$MEM_GB" -e CPUS="$CPUS" -e QUOTA_GB="$QUOTA_GB" -e RUNTIME="$RUNTIME" \
  --log-opt max-size=10m --log-opt max-file=2 node:22-slim node /app/boxd.js >/dev/null
sleep 2; curl -fsS -H "x-box-token: $(cat "$BASE/token")" http://127.0.0.1:8787/health && echo

echo "== 5/5 Cloudflare Tunnel (ไม่ต้องเปิดพอร์ตบนเครื่อง)"
if ! command -v cloudflared >/dev/null; then
  curl -fsSL -o /tmp/cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb && dpkg -i /tmp/cloudflared.deb >/dev/null && rm -f /tmp/cloudflared.deb
fi
if [ -n "${CF_TUNNEL_TOKEN:-}" ]; then cloudflared service uninstall >/dev/null 2>&1 || true; cloudflared service install "$CF_TUNNEL_TOKEN" >/dev/null 2>&1; fi
systemctl is-active -q cloudflared && echo "Tunnel: ทำงานอยู่" || echo "Tunnel: ยังไม่ได้ตั้ง (รันใหม่พร้อม CF_TUNNEL_TOKEN=...)"

echo
echo "เสร็จแล้ว ✅  ใส่ค่านี้ในหลังบ้าน Kyber → ตั้งค่า → Kyber Box:"
echo "  Token ของ boxd: $(cat "$BASE/token")"
echo "(ห้ามส่ง token นี้ในแชต · ดูใหม่ได้ด้วย: cat $BASE/token)"
