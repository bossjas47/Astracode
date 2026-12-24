# the lines the AI really wrote, in order, from the snapshots -> clip4/code.json : [{t, path, lines}]
import subprocess,json,re
G=['git','--git-dir=/home/dev/snap/.git','-c','safe.directory=*']; g=lambda *a:subprocess.run(G+list(a),capture_output=True,text=True,errors='replace').stdout
EJ=json.load(open('/tmp/claude-0/s/037736726891/scratchpad/clip4/events.json')); W={z['h']:z['t'] for z in EJ['size']}; out=[]; prev='4b825dc642cb6eb9a060e54bf8d69288fbee4904'
for l in g('log','--reverse','--format=%H %s').splitlines():
    h,s=l.split()[:2]; d=g('diff','--unified=0','--no-color',prev,h,'--','src','public','scripts','tests'); prev=h; path=None; cur=None
    for x in d.splitlines():
        if x.startswith('+++ b/'):
            path=x[6:]; cur=None
            if re.search(r'\.(js|mjs|css|html)$',path): cur=dict(t=W.get(h[:9],0),path=path,lines=[]); out.append(cur)
        elif x.startswith('+') and not x.startswith('+++') and cur is not None: cur['lines'].append(x[1:].replace('\t','  ')[:220])
out=[o for o in out if o['lines']]; json.dump(out,open('/tmp/claude-0/s/037736726891/scratchpad/clip4/code.json','w'),ensure_ascii=False)
print(len(out),sum(len(o['lines']) for o in out)); print(' '.join(f"{int(o['t'])//60}:{int(o['t'])%60:02d} {o['path']}+{len(o['lines'])}" for o in out))
