# sheet.py tall|wide <beats,…> <cols> [scale] : finished frames side by side -> look.png
import sys; from PIL import Image
S='/tmp/claude-0/s/037736726891/scratchpad/clip4/'; v,b,c=sys.argv[1],[int(float(q)*15+.5) for q in sys.argv[2].split(',')],int(sys.argv[3]); k=float(sys.argv[4]) if len(sys.argv)>4 else .33
ims=[Image.open(S+f'out/{v}/{n:05d}.jpg') for n in b]; w,h=int(ims[0].width*k),int(ims[0].height*k); r=-(-len(ims)//c); o=Image.new('RGB',((w+12)*c,(h+12)*r),'#777')
for i,m in enumerate(ims): o.paste(m.resize((w,h),Image.LANCZOS),((i%c)*(w+12),(i//c)*(h+12)))
o.save(S+'look.png'); print(o.size)
