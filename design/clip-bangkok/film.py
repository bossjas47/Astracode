# film.json: the brief, the pictures and the numbers of the run
import json,re
S='/tmp/claude-0/s/037736726891/scratchpad/clip4/'; EJ=json.load(open(S+'events.json')); L=json.load(open(S+'snap/list.json')); B=[]
for l in open('/home/dev/bangkok/BRIEF.md',encoding='utf8').read().splitlines():
    l=l.strip()
    if not l: continue
    B.append(['#',re.sub(r'^#+\s*','',l)] if l.startswith('#') else ['p',l.replace('`','')])
N=json.load(open(S+'nums.json')); pick=json.load(open(S+'pick.json')) if __import__('os').path.exists(S+'pick.json') else None
import os
VW=json.load(open(S+'snap/views.json')) if os.path.exists(S+'snap/views.json') else []; ALL=L+VW; end1=EJ['runs'][0][2]-EJ['runs'][0][1]
if pick: shots=[dict(t=q['t'],id=q['id']) for k in pick for q in ALL if q['id']==k]
else: shots=[dict(t=q['t'],id=q['id']) for q in L if q['w']>1000 and (('day' in q['f'] and q['t']<=end1) or (q['t']>end1 and q['f'].startswith('redesign/desktop') and 'night-final' not in q['f'] and ('afternoon' in q['f'])))]
shots+=json.load(open(S+'fix.json')) if os.path.exists(S+'fix.json') else []
shots.sort(key=lambda q:q['t'])
json.dump(dict(brief=B,shots=shots,size=EJ['size'],nums=N),open(S+'film.json','w'),ensure_ascii=False); print(len(B),shots)
