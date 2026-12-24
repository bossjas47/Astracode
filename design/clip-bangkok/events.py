# real run logs -> clip4/events.json : what happened when (seconds since the first request), and the size of the project over time
import json,subprocess,re,sys
R='/home/dev/run/'; runs=sys.argv[1:] or ['r1']; ev=[]; marks=[]; t0=None; use=[]
for r in runs:
    first=None; last=None
    for l in open(R+r+'.jsonl',encoding='utf8'):
        t,_,j=l.partition(' ')
        try: d=json.loads(j)
        except Exception: continue
        t=int(t)/1000; t0=t0 or t; first=first or t; last=t; k=d.get('type'); i=d.get('item') or {}
        if k=='turn.completed': use.append((r,d.get('usage')))
        if k!='item.completed': continue
        y=i.get('type')
        if y=='command_execution': ev.append(dict(run=r,t=round(t-t0,1),k='cmd',text=i['command'].replace('/bin/bash -lc ',''),exit=i.get('exit_code'),out=(i.get('aggregated_output') or '')[-1500:]))
        elif y=='file_change': ev.append(dict(run=r,t=round(t-t0,1),k='file',text=', '.join(c['kind']+' '+c['path'].split('bangkok/')[-1] for c in i['changes'])))
        elif y=='agent_message': ev.append(dict(run=r,t=round(t-t0,1),k='say',text=i.get('text','')))
        elif y=='reasoning': ev.append(dict(run=r,t=round(t-t0,1),k='think',text=i.get('text','')))
        else: ev.append(dict(run=r,t=round(t-t0,1),k=y,text=''))
    marks.append((r,round(first-t0,1),round(last-t0,1)))
# working time: the pauses between two requests are not counted
def work(t):
    o=0
    for r,a,b in marks:
        if t<a: return o
        if t<=b: return o+t-a
        o+=b-a
    return o
for e in ev: e['t']=round(work(e['t']),1)
G=['git','--git-dir=/home/dev/snap/.git','-c','safe.directory=*']; g=lambda *a:subprocess.run(G+list(a),capture_output=True,text=True).stdout
size=[]
for l in g('log','--reverse','--format=%H %s').splitlines():
    h,s=l.split()[:2]; fs=[f for f in g('ls-tree','-r','--name-only',h).splitlines() if re.match(r'(src|public|scripts|tests)/',f) and re.search(r'\.(js|mjs|css|html|glsl)$',f)]; n=0
    if fs: n=sum(int(x.rsplit(':',1)[1]) for x in g('grep','-c','',h,'--',*fs).splitlines() if ':' in x)
    size.append(dict(t=round(work(int(s)-t0),1),abs=int(s),h=h[:9],files=len(fs),lines=n,dist=bool(g('ls-tree','--name-only',h,'dist/index.html').strip())))
json.dump(dict(t0=t0,total=round(sum(b-a for _,a,b in marks),1),runs=marks,usage=use,ev=ev,size=size),open('/tmp/claude-0/s/037736726891/scratchpad/clip4/events.json','w'),ensure_ascii=False,indent=0)
print('events',len(ev),'runs',marks,'usage',use); print(' '.join(f"{int(s['t'])//60}:{int(s['t'])%60:02d}={s['files']}f/{s['lines']}l{'*' if s['dist'] else ''}" for s in size))
