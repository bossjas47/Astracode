# Original music for the coding clip: 120 BPM, D minor that opens into F major. Follows the cut (cut.json: [{id,beats}]). Every sound is made here, no samples.
import sys, re, json
sys.argv=['mk.py','none']; SRC=open('/tmp/claude-0/s/037736726891/scratchpad/clip/music/mk.py',encoding='utf-8').read(); exec(SRC[:SRC.index("if W=='desk':")])
CUT=json.load(open('/tmp/claude-0/s/037736726891/scratchpad/clip4/cut.json')); at={}; b=0
for s in CUT: at[s['id']]=(b,s['beats']); b+=s['beats']
END=b; m=Mix(120,END*.5+1.6)
C={'Dm':(38,[62,65,69,72],[50,57,62,65]),'Bb':(34,[62,65,69,74],[46,53,58,62]),'F':(41,[60,64,69,72],[53,57,60,64]),'C':(36,[60,64,67,74],[48,55,60,64]),'Gm':(43,[62,65,70,74],[55,58,62,65]),'Am':(33,[60,64,67,72],[45,52,57,60])}
# feel of each scene: k kick (0 none, 1 half, 2 four on the floor, 3 half time), s clap, h hats 0-3, b bass (0 none 1 long 2 off-beat 3 driving), a arp 0-2, e keys 0-2, t shaker, fc brightness
F={'hook':dict(k=1,s=0,h=1,b=1,a=1,e=0,t=1,fc=900),'page':dict(k=2,s=0,h=1,b=2,a=0,e=0,t=1,fc=900),'setup':dict(k=2,s=0,h=1,b=2,a=0,e=1,t=1,fc=950),'ask1':dict(k=2,s=1,h=1,b=2,a=0,e=1,t=1,fc=1000),'brief':dict(k=2,s=1,h=2,b=2,a=1,e=1,t=1,fc=1100),
 'lapse1':dict(k=2,s=1,h=2,b=3,a=2,e=0,t=1,fc=1150),'first':dict(k=0,s=0,h=0,b=1,a=0,e=0,t=0,fc=520),'ask2':dict(k=0,s=0,h=1,b=1,a=0,e=0,t=1,fc=620),'lapse2':dict(k=2,s=1,h=2,b=3,a=2,e=0,t=1,fc=1000),'ask3':dict(k=0,s=0,h=1,b=1,a=0,e=0,t=1,fc=560),'lapse3':dict(k=2,s=1,h=2,b=3,a=2,e=0,t=1,fc=900),'ask4':dict(k=0,s=0,h=1,b=1,a=0,e=0,t=1,fc=600),'lapse4':dict(k=2,s=0,h=2,b=3,a=2,e=0,t=1,fc=1000),
 'fix5':dict(k=2,s=1,h=2,b=3,a=1,e=0,t=1,fc=950),'fix6':dict(k=2,s=1,h=2,b=3,a=2,e=0,t=1,fc=1150),'fix7':dict(k=2,s=1,h=3,b=3,a=2,e=0,t=1,fc=1400),
 'reveal':dict(k=2,s=1,h=3,b=3,a=1,e=2,t=1,fc=1700),'tap':dict(k=2,s=1,h=2,b=2,a=1,e=2,t=1,fc=1400),'route':dict(k=2,s=1,h=3,b=3,a=1,e=2,t=1,fc=1450),'ride':dict(k=2,s=1,h=3,b=3,a=2,e=2,t=1,fc=1550),
 'night':dict(k=3,s=2,h=1,b=1,a=0,e=0,t=1,fc=700),'nums':dict(k=2,s=1,h=2,b=2,a=0,e=1,t=1,fc=1200),'end':dict(k=0,s=0,h=0,b=0,a=0,e=0,t=0,fc=1000)}
P={'hook':['Dm','Bb','F','C'],'page':['Dm','Bb','C'],'first':['Gm','Bb'],'ask2':['Gm','Am'],'lapse2':['Dm','Bb','F','C'],'ask3':['Gm','Bb'],'lapse3':['Dm','Bb','Gm','Am'],'ask4':['Gm','Am'],'lapse4':['Bb','C','Dm','C'],'fix5':['Dm','Bb'],'fix6':['Gm','Bb'],'fix7':['C','C'],'reveal':['Bb','F','C','Dm'],'tap':['Bb','F','C','Dm'],'route':['Bb','C','Am','Dm'],'ride':['Bb','C','Am','Dm'],'night':['Dm','Bb','F','Am'],'nums':['Bb','C','Dm','F'],'end':['Bb','C','F','F']}
pan4=(-.35,.2,-.1,.35); arpi={}
for s in CUT:
    o0,n=at[s['id']]; q=F.get(s['id'],F['brief']); pr=P.get(s['id'],['Dm','Bb','F','C']); per=2 if n<=6 or s['id'] in('end',) else 4 if n>=16 else 2; step=0
    while step<n:
        ln=min(per,n-step); ch=pr[(step//per)%len(pr)]; r,e,p=C[ch]; o=o0+step; last=o0+step+ln>=END
        if s['id']=='end' and step>=4: break
        up=min(1,step/max(1,n)); fc=q['fc']*(1+.7*up if s['id'].startswith('lapse') else 1)
        for z in p: m.put('pad',pad(z,ln*m.b,fc,.5,.25 if s['id'] in('reveal','end') else .4),o,.8)
        if q['e']==0 and not s['id'].startswith('lapse'):
            for k,z in enumerate(e): m.put('ep',ep(z,(ln-.2)*m.b,.42),o+k*.03,.8,pan4[k],.003)
        if q['e']==1:
            for h0 in range(0,ln,2):
                for a1,l1,v1 in((0,.9,.48),(.75,.5,.34),(1.5,.45,.4)):
                    for k,z in enumerate(e): m.put('ep',ep(z,l1*m.b,v1),o+h0+a1+k*.008,.74,pan4[k],.003)
        if q['e']==2:
            for h0 in range(ln*2):
                for k,z in enumerate(e): m.put('ep',ep(z,.4*m.b,(.5,.28,.38,.3)[h0%4]),o+h0*.5+k*.005,.66,pan4[k],.003)
        if q['b']==1: m.put('bass',bass(r,(ln-.15)*m.b,.6),o)
        if q['b']==2:
            for h0 in range(ln): m.put('bass',bass(r+(12 if h0%4==3 else 0),.42*m.b,.6),o+h0+.5); 
            m.put('bass',bass(r,.4*m.b,.5),o)
        if q['b']==3:
            for h0 in range(ln*4): m.put('bass',bass(r+(12 if h0%8==6 else 0),.2*m.b,(.62,.36,.5,.4)[h0%4]),o+h0*.25)
        if q['a']:
            sc=sorted(set(e+[z+12 for z in e])); cnt=ln*(4 if q['a']==2 else 2)
            for h0 in range(cnt):
                j=arpi.get('i',0); arpi['i']=j+1; z=sc[[0,2,4,1,3,5,2,6][j%8]%len(sc)]+(12 if q['a']==2 and up>.5 and j%4==2 else 0); m.put('plk',pluck(z,(.2+.12*up if s['id'].startswith('lapse') else .27)+(.07 if j%4==0 else 0)),o+h0*(.25 if q['a']==2 else .5),1,-.45+.9*((j*3)%4)/3,.002)
        step+=ln
    kk=n if s['id']!='end' else 0
    for h0 in range(kk):
        o=o0+h0
        if q['k']==1 and h0%2==0: m.kick(o,.7)
        if q['k']==2: m.kick(o,.84 if h0%2==0 else .74)
        if q['k']==3 and h0%4==0: m.kick(o,.84); m.kick(o+2.75,.46)
        if q['s']==1 and (o0+h0)%2==1: m.put('snap',snap(.5),o,1,.05,.002)
        if q['s']==2 and h0%4==2: m.put('snap',snap(.5),o,1,.05,.002)
        if q['h']>=1: m.put('hat',hat(.26),o+.5,1,.22,.002)
        if q['h']>=2: m.put('hat',hat(.14),o,1,.22,.002); m.put('hat',hat(.12),o+.75,1,.3,.003)
        if q['h']>=3: m.put('hat',hat(.3,16),o+.5,1,.18,.002); m.put('hat',hat(.1),o+.25,1,.3,.003)
        if q['t']: [m.put('shk',shk((.16,.07,.12,.08)[k]),o+k*.25,1,-.35,.003) for k in range(4)]
def S(id,ns,bus='plk',f=pluck,off=0):
    if id in at:
        o,n=at[id]
        for k,(a,z,v) in enumerate(ns):
            if a+off<n: m.put(bus,f(z,v),o+off+a,1,(-.3,.3,-.12,.2,0)[k%5],.003)
def rise(id,ln,v=.18):
    if id in at: o,n=at[id]; m.put('fx',swell(ln*m.b,v),o-ln)
S('hook',[(0,74,.34),(1.5,77,.32),(2.5,81,.32),(4,79,.3),(5.5,76,.3)],'bell',bell); rise('page',2,.12); S('page',[(0,69,.34),(1,72,.3),(2.5,74,.32),(3.5,72,.28),(4.5,69,.3)],'mar',mar)
S('lapse1',[(k*4+a,z,.34) for k in range(5) for a,z in((0,69),(1.5,72),(2.5,74),(3.5,77 if k%2 else 72))],'mar',mar)
S('ask2',[(0,70,.34),(1.5,69,.3),(3,65,.32),(4.5,64,.3)],'mar',mar); S('first',[(0,74,.3),(2,70,.28)],'bell',bell); S('ask3',[(0,74,.32),(1.5,70,.3),(3,69,.3),(4.5,65,.3)],'mar',mar); S('lapse2',[(0,72,.32),(1.5,74,.3),(2.5,77,.32),(4,76,.32),(5.5,74,.3),(6.5,72,.3)],'mar',mar)
S('lapse3',[(k*4+a,z,.32) for k in range(3) for a,z in((0,65),(1.5,69),(2.5,70 if k%2 else 72),(3.5,69))],'mar',mar); S('ask4',[(0,70,.34),(1,72,.3),(2,74,.32),(3.5,72,.3)],'mar',mar)
S('fix5',[(0,69,.32),(1.5,72,.3),(2,74,.34),(3.5,77,.3)],'mar',mar); S('fix6',[(0,70,.32),(1.5,74,.3),(2,77,.34),(3.5,79,.3)],'mar',mar); S('fix7',[(0,72,.32),(1.5,76,.3),(2,79,.34),(3,84,.3)],'mar',mar)
LAST=next(k for k in ('fix7','lapse4','lapse3','lapse2') if k in at)
if LAST in at:
    o,n=at[LAST]; k=0; t=max(0,n-6)
    while t<n-.01: m.put('snap',snap(.16+.3*(t-(n-6))/6),o+t,1,.0,.002); t+=.5 if t<n-4 else .25 if t<n-1.5 else .125
    m.put('fx',swell(7.6*m.b,.26),o+n-7.6)
S('reveal',[(0,81,.44),(.5,84,.38),(1.5,86,.42),(3,84,.36),(4,81,.4),(5,79,.36),(5.5,77,.36),(6.5,79,.38)]); S('reveal',[(0,86,.3),(.1,89,.26),(.2,93,.2),(4,84,.24)],'bell',bell); 
S('tap',[(0,77,.36),(1.5,81,.34),(2.5,79,.34),(4,76,.34),(5,74,.32)]); S('route',[(0,81,.4),(.5,84,.34),(1.5,86,.4),(3,84,.34),(4,86,.4),(5.5,89,.36),(6.5,88,.34)]); S('ride',[(0,89,.36),(1,86,.32),(2,84,.34),(3.5,81,.32),(4.5,84,.34)])
rise('night',2,.16); S('night',[(0,81,.3),(1.5,77,.26),(3,74,.28),(4.5,76,.26),(6,72,.26),(7,69,.24)],'bell',bell); S('night',[(.5,62,.26),(2,65,.26),(3.5,69,.24),(5,64,.26),(6.5,60,.24)],'mar',mar)
rise('nums',1.5,.12); S('nums',[(k,z,.34) for k,z in enumerate((74,77,79,81,84))],'mar',mar)
if 'end' in at:
    o,n=at['end']; m.kick(o,.8); m.kick(o+4,.7); S('end',[(0,77,.36),(.5,81,.32),(1,84,.3),(2,79,.34),(2.5,84,.3),(4,81,.34),(4.12,84,.3),(4.24,89,.28),(4.36,93,.2)],'bell',bell); [m.put('ep',ep(z,min(6,n-4)*m.b,.44),o+4+k*.05,.74,(-.4,.3,-.2,.25,-.1,.4)[k]) for k,z in enumerate([41,53,57,60,64,69])]; m.put('bass',bass(29,min(5.5,n-4)*m.b,.5),o+4)
B=m.B; [B.setdefault(k,np.zeros((m.N,2))) for k in('mar','bell','plk','fx','snap','ep','kick','hat','shk')]; dk=m.duck(.4); mel=B['plk']*.54+B['bell']*.46+B['mar']*.5; ec=m.echo(mel,.75,.36)
dry=B['pad']*dk*.30+B['ep']*(.5+.5*dk)*.36+B['bass']*(.3+.7*dk)*.46+B['kick']*.6+B['snap']*.5+B['hat']*.44+B['shk']*.42+mel+ec*.62+B['fx']*.5
wet=m.verb(B['pad']*.15+B['ep']*.22+mel*.4+ec*.3+B['snap']*.16+B['fx']*.3+B['hat']*.04); m.mix=dry+wet*.8; finish(m,'/tmp/claude-0/s/037736726891/scratchpad/clip4/music/song.wav',-15.0,1.4)
