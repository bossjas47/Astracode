#!/bin/bash
# make.sh tall|wide : render one format in 2 parts, then encode with the music (+ clicks)
cd /tmp/claude-0/s/037736726891/scratchpad/clip4; v=$1; s=$(date +%s); mkdir -p out/$v; rm -f out/$v/*.jpg
n=$(node -e "const c=require('fs').readFileSync('cut.json','utf8');console.log(Math.round(JSON.parse(c).reduce((a,s)=>a+s.beats,0)*15))"); h=$((n/2))
(node render.mjs $v 0 $h & node render.mjs $v $h $n & wait) | tail -2; echo "frames $(ls out/$v | wc -l) of $n in $(( $(date +%s)-s )) s"
a=music/mix-$v.wav; [ -f $a ] || a=music/song.wav
ffmpeg -v error -y -framerate 30 -i out/$v/%05d.jpg -i $a -vf "scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset medium -crf 18 -tune animation -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -shortest kyber-code-$v.mp4
ls -la kyber-code-$v.mp4 | awk '{print $5}'; echo "MADE $(( $(date +%s)-s )) s"
