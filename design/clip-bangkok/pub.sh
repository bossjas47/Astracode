#!/bin/bash
# pub.sh : the finished demo site -> demo-bangkok/{dist,source} in the repo (no data file, no packages, no pictures)
set -e
F=/home/dev/bangkok; T=/home/user/Astracode/demo-bangkok; S=/tmp/claude-0/s/037736726891/scratchpad/clip4
rm -rf "$T/dist" "$T/source"; mkdir -p "$T/dist" "$T/source"
cp -r "$F/dist/." "$T/dist/"; cp "$S/_headers" "$T/dist/_headers"
for q in AGENTS.md BRIEF.md README.md LOOK.md package.json package-lock.json .gitignore public requests scripts src tests; do [ -e "$F/$q" ] && cp -r "$F/$q" "$T/source/"; done
chown -R root:root "$T"; find "$T" -type f -exec chmod 644 {} +; find "$T" -type d -exec chmod 755 {} +
echo "dist $(du -sh "$T/dist" | cut -f1), $(find "$T/dist" -type f | wc -l) files; source $(du -sh "$T/source" | cut -f1), $(find "$T/source" -type f | wc -l) files"
grep -rIlE 'astra-[a-z0-9]{8}|sk-[A-Za-z0-9]{12}|kyb_[A-Za-z0-9]{8}|Bearer [A-Za-z0-9]|[A-Za-z0-9._%+-]+@(gmail|hotmail|kyber\.test)' "$T" || echo "no key or mail address found"
