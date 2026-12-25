# strip.py <foot name> <frames,…|every N> <cols> <width> <out> : a contact sheet of a recording
import sys, os, json
from PIL import Image, ImageDraw
S='/tmp/claude-0/s/037736726891/scratchpad/clip4/'; name,fr,cols,w,out=sys.argv[1:6]; cols=int(cols); w=int(w); d=S+'foot/'+name+'/'; fs=sorted(f for f in os.listdir(d) if f.endswith('.jpg'))
ix=list(range(0,len(fs),int(fr[1:]))) if fr[0]=='/' else [int(x) for x in fr.split(',')]; ix=[i for i in ix if i<len(fs)]; ims=[]
for i in ix:
    a=Image.open(d+fs[i]).convert('RGB'); a=a.resize((w,round(a.height*w/a.width)),Image.LANCZOS); ImageDraw.Draw(a).text((6,6),str(i),fill=(255,80,40)); ims.append(a)
h=ims[0].height; rows=(len(ims)+cols-1)//cols; c=Image.new('RGB',(cols*(w+4),rows*(h+4)),(120,120,120))
for k,a in enumerate(ims): c.paste(a,((k%cols)*(w+4),(k//cols)*(h+4)))
c.save(S+out,quality=92); print(name,len(fs),'frames',c.size, json.load(open(S+'foot/'+name+'.json'))['marks'] if os.path.exists(S+'foot/'+name+'.json') else '')
