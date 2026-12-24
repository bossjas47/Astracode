#!/bin/bash
# rec.sh <port> <t|w> <scene…> : records the scenes of the finished site one after another in one format
S=/tmp/claude-0/s/037736726891/scratchpad/clip4; cd $S; P=$1; F=$2; shift 2
[ $F = t ] && A="405 720 2.6667" || A="1440 810 1.3333"
for s in "$@"; do Q="/?t=960&dpr=2"; X=s3-$s.mjs; [ $s = night ] && Q="/?t=1200&dpr=2"
  timeout 1500 node cap.mjs $s-$F "http://127.0.0.1:$P$Q" $A 2026-12-25T09:00:00Z $S/$X > log-$s-$F.txt 2>&1; echo "$s-$F: $(tail -n 1 log-$s-$F.txt | cut -c1-300)"; done
