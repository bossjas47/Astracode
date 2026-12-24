# the AI's own screenshots at every state -> snap/<pre>-<id>.jpg + snap/list.json ; shots.py
import subprocess,json,io,os
from PIL import Image
S='/tmp/claude-0/s/037736726891/scratchpad/clip4/'; G=['git','--git-dir=/home/dev/snap/.git','-c','safe.directory=*']; g=lambda *a:subprocess.run(G+list(a),capture_output=True).stdout
EJ=json.load(open(S+'events.json')); os.makedirs(S+'snap',exist_ok=True); seen={}; L=[]
for z in EJ['size']:
    for l in g('ls-tree','-r',z['h'],'shots').decode().splitlines():
        a,f=l.split('\t'); b=a.split()[2]
        if b in seen or not f.endswith(('.png','.jpg','.webp')): continue
        seen[b]=1; im=Image.open(io.BytesIO(g('cat-file','blob',b))).convert('RGB'); i=len(L); im.save(S+f'snap/{i:03d}.jpg',quality=93); L.append(dict(id=f'{i:03d}',t=z['t'],f=f[6:],w=im.width,h=im.height))
json.dump(L,open(S+'snap/list.json','w')); print('\n'.join(f"{q['id']} {int(q['t'])//60}:{int(q['t'])%60:02d} {q['f']} {q['w']}x{q['h']}" for q in L))
