# the pictures the AI itself opened while working (view_image), with the working time -> snap/v<NNN>.jpg + snap/views.json
import json,io,base64,glob,datetime,sys,os
from PIL import Image
S='/tmp/claude-0/s/037736726891/scratchpad/clip4/'; EJ=json.load(open(S+'events.json')); t0=EJ['t0']; runs=EJ['runs']; L=[]
def work(t):
    o=0
    for r,a,b in runs:
        if t<a: return o
        if t<=b: return o+t-a
        o+=b-a
    return o
os.makedirs(S+'snap',exist_ok=True)
for f in glob.glob(S+'snap/v*.jpg'): os.unlink(f)
for f in sorted(glob.glob('/home/dev/.codex/sessions/2026/12/2*/rollout-*.jsonl')):
    calls={}
    for l in open(f,encoding='utf8'):
        if 'view_image' not in l and 'input_image' not in l: continue
        d=json.loads(l); p=d.get('payload') or {}
        if p.get('type')=='function_call' and p.get('name')=='view_image': calls[p['call_id']]=json.loads(p.get('arguments') or '{}').get('path','')
        if p.get('type')=='function_call_output' and isinstance(p.get('output'),list):
            t=datetime.datetime.fromisoformat(d['timestamp'].replace('Z','+00:00')).timestamp()
            for o in p['output']:
                u=o.get('image_url') if o.get('type')=='input_image' else None
                if not u: continue
                im=Image.open(io.BytesIO(base64.b64decode(u.split(',',1)[1]))).convert('RGB'); i=len(L); im.save(S+f'snap/v{i:03d}.jpg',quality=93); L.append(dict(id=f'v{i:03d}',t=round(work(t-t0),1),raw=round(t-t0,1),f=calls.get(p.get('call_id'),''),w=im.width,h=im.height))
json.dump(L,open(S+'snap/views.json','w')); print('\n'.join(f"{q['id']} {int(q['t'])//60}:{int(q['t'])%60:02d} {q['f']} {q['w']}x{q['h']}" for q in L))
