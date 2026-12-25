#!/bin/bash
# rec7.sh <port> <t|w> <low|full> <scene…> : records scenes of the finished site one after another in one format
S=/tmp/claude-0/s/037736726891/scratchpad/clip4; cd $S; P=$1; F=$2; L=$3; shift 3
if [ $L = low ]; then N=x-; [ $F = t ] && A="405 720 1" || A="1440 810 .5"; D=1; else N=; D=2; [ $F = t ] && A="405 720 2.6667" || A="1440 810 1.3333"; fi
for s in "$@"; do case $s in hook) T=960;; open) T=${OPEN_T:-975};; go) T=${GO_T:-1045};; night) T=1200;; esac
  xvfb-run -a -s "-screen 0 2600x2200x24" node capg.mjs $N$s-$F "http://127.0.0.1:$P/?t=$T&dpr=$D" $A 2026-12-25T09:00:00Z $S/s7-$s.mjs > log7-$N$s-$F.txt 2>&1; echo "$N$s-$F: $(tail -n 2 log7-$N$s-$F.txt | cut -c1-400)"; done
