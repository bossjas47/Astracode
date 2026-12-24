# the AI's own four screenshots on one sheet: python3 -I four.py <dir> [names]
import sys, glob, os
from PIL import Image
D=sys.argv[1].rstrip('/')+'/'
def f(*k):
    c=[p for p in glob.glob(D+'*.png') if all(q in os.path.basename(p) for q in k)]
    return max(c,key=os.path.getmtime) if c else None
S=[f('desktop','afternoon'),f('desktop','night'),f('mobile','afternoon'),f('mobile','night')]
print(S)
a,b,c,d=[Image.open(p).convert('RGB') for p in S]
w=1000; h=round(a.size[1]*w/a.size[0]); mh=h*2+10; mw=round(c.size[0]*mh/c.size[1])
o=Image.new('RGB',(w+20+mw*2,mh),'#888'); o.paste(a.resize((w,h)),(0,0)); o.paste(b.resize((w,h)),(0,h+10)); o.paste(c.resize((mw,mh)),(w+10,0)); o.paste(d.resize((mw,mh)),(w+20+mw,0)); o.save('/tmp/claude-0/s/037736726891/scratchpad/clip4/look.png')
