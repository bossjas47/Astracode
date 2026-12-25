#!/bin/bash
# enc.sh tall|wide : frames already in out/<v> + music -> kyber-code-<v>.mp4
cd /tmp/claude-0/s/037736726891/scratchpad/clip4; v=$1; s=$(date +%s); a=music/mix-$v.wav; [ -f $a ] || a=music/song.wav
ffmpeg -v error -y -framerate 30 -i out/$v/%05d.jpg -i $a -vf "scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset medium -crf 18 -tune animation -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -shortest kyber-code-$v.new.mp4 && mv kyber-code-$v.new.mp4 kyber-code-$v.mp4
ls -la kyber-code-$v.mp4 | awk '{print $5}'; echo "ENCODED $v in $(( $(date +%s)-s )) s"
