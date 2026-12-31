"""A whole track written by hand with engine/audio/groove.py, for when no music can be generated. The person who judged it called it great.
Read it for how it is made: a groove for every scene, a chord between the hits, a tune that rests where the picture plays, half a beat of nothing before the arrivals. Do not reuse its notes, form or players: they belong to one film.
In a film it is films/x/track.py: run it first, then score.py with Track and song.foley() as for generated music. sound.json still needs music.bpm, key and form, and "touch"."""
import json, subprocess, sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(next(p for p in HERE.parents if (p / 'engine/audio').exists()) / 'engine/audio'))
from groove import *; from groove import _write
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'sound'
B=60/128.571429; S=B/4; D=29.866667; R=Rack(D); g=np.random.default_rng(9)
bar=lambda b,s=0: b*4*B+s*S+(.017 if s%2 else 0)
K=thump(50,.27); 
def st(y,ms=9,g_=.5): # a short late copy, other side: width without phase trouble in the low end
    k=int(ms/1000*SR); y=y if y.ndim==2 else np.stack([y,y],1); late=np.concatenate([np.zeros((k,2)),filtS(y,300)[:-k]]); return y+g_*np.stack([late[:,0],-late[:,1]],1)
def filtS(y,f): return np.stack([filt(y[:,c],'hp',f) for c in(0,1)],1)
def shake(v): # two different grains, one each side
    return np.stack([metal(.05,g.uniform(.94,1.06),6200),metal(.05,g.uniform(.94,1.06),6200)],1)*v
def ride(d=.2): a,b=metal(d,.93,6000),metal(d,1.07,6000); return np.stack([a,b],1)
def vow(n,d,a='ao',v=1.):
    """a small mouth: a saw whose two or three loud places move from one vowel to the next"""
    F=dict(a=(780,1250,2700),o=(480,860,2500),e=(520,1850,2600),i=(320,2250,3000)); f=hz(n); t=T(d); c=np.linspace(0,1,60); u=np.interp(t/d,c,np.clip(c*1.6,0,1)); y=np.zeros(len(t)); ph=phase(f*(1-.05*np.exp(-t/.02)+.004*np.sin(2*np.pi*5.5*t)))
    for h in range(1,int(6000/f)):
        A=0
        for k in range(3): fr=F[a[0]][k]+(F[a[1]][k]-F[a[0]][k])*u; A=A+(1,.7,.3)[k]*np.exp(-((f*h-fr)/(90+.09*fr))**2)
        y+=(A+.02)*np.sin(h*ph)/h**.5
    return fade(y/abs(y).max()*np.minimum(1,t/.008)*np.exp(-np.maximum(0,t-d*.6)/(d*.15)),.002,.02)*v
def slide(n0,n1,d): # one note that climbs, played like a rubber string
    t=T(d); f=hz(n0)*(hz(n1)/hz(n0))**((t/d)**1.5); ph=phase(f); y=np.sin(ph)+.35*np.sin(2*ph)+.12*np.sin(3*ph); return fade(y/abs(y).max()*(.35+.65*(t/d)),.02,.012)
#        open title ask  ask  work............  night  chats...........
CH={0:[50,57,60,64,65],1:[43,57,59,64,65],2:[50,57,60,64,65],3:[43,57,59,62,65],4:[50,57,60,64,65],5:[43,57,59,64,65],6:[50,60,64,65,69],7:[43,59,62,65,69],8:[41,57,60,64,67],9:[43,57,60,62,65],10:[41,57,60,64,67],11:[43,59,62,64,69],12:[45,60,64,67,71],13:[43,59,62,65,69]}
hole=lambda b,s: (b,s) in {(3,14),(3,15),(9,14),(9,15),(11,14),(11,15)}   # everyone out for half a beat, then the arrival
def drums(b,kick,clap,hat,open_=(),clk=((3,1500),(6,1900),(11,1500),(14,2150)),v=1.):
    for s in kick: hole(b,s) or R.put('kick',K,bar(b,s),.95 if s%4==0 else .6)
    for s in clap: hole(b,s) or R.put('drum',st(clapper(.17,1.15),13,.7),bar(b,s),.46*v)
    for s in hat:
        if not hole(b,s): R.put('hat',shake(1),bar(b,s),(.34,.2,.42,.24)[s%4]*g.uniform(.75,1.15)*v)
    for s in open_: hole(b,s) or R.put('hat',ride(),bar(b,s),.34*v)
    for i,(s,f) in enumerate(clk): hole(b,s) or R.put('claw',clack(f*g.uniform(.98,1.02)),bar(b,s),.36*g.uniform(.8,1.1),(-.7,.7,-.5,.8)[i%4])
F4=(0,4,8,12); A16=range(16)
drums(0,(0,7,10),(),(2,6,10,14),v=.7)
drums(1,F4,(4,12),A16,(2,6,10,14))
drums(2,(0,6,10),(8,),(2,4,6,10,12,14),(),v=.85); drums(3,(0,6,10,13),(8,),(2,4,6,8,10,12),(),v=.85)         # typing: the beat halves and leaves the keys in front
drums(4,F4,(4,12),A16,(2,6,10,14)); drums(5,F4+(15,),(4,12),A16,(2,6,10,14)); drums(6,F4,(4,12,15),A16,(2,6,10,14)); drums(7,(0,4,8,11,14),(4,12,14),A16,(2,6,10))
drums(8,(),(),(),(),((6,1900),(14,2150))); drums(9,(),(),(),(),((3,1500),(6,1900),(11,1500)))
drums(10,F4,(4,12),A16,(2,6,10,14)); drums(11,F4,(4,12),A16,(2,6,10)); drums(12,F4,(4,12),A16,(2,6,10,14)); drums(13,(0,4,8,10,12),(4,12,13,14),A16,(2,6,10))
for s in range(6): R.put('drum',st(clapper(.1,.8),13,.7),bar(9,8+s),.10+.05*s)
R.put('kick',K,bar(9,12),.6)
def bass(b,q):
    pr=None
    for s,n,d,o in q:
        if hole(b,s): continue
        R.put('bass',bassline(n,d*S*.86,o,pr),bar(b,s),.62); pr=n
bass(0,[(0,38,3,.5),(7,38,2,.6),(10,41,2,.6),(13,43,3,.8)])
bass(1,[(2,43,2,.9),(6,43,1,.8),(7,55,1,1.1),(10,43,2,.9),(13,47,1,.9),(14,48,2,1.)])
bass(2,[(0,38,5,.35),(6,38,3,.4),(10,45,3,.4)]); bass(3,[(0,43,5,.35),(6,43,3,.45),(10,41,2,.5),(12,40,2,.6)])
bass(4,[(2,38,1,1),(3,38,1,.8),(6,38,1,1),(7,50,1,1.2),(10,38,2,1),(14,41,1,1),(15,42,1,1)])
bass(5,[(2,43,1,1),(3,43,1,.8),(6,43,1,1),(7,55,1,1.2),(10,43,2,1),(13,53,1,1.2),(14,50,2,1.1)])
bass(6,[(2,38,1,1),(3,38,1,.8),(6,48,1,1.2),(7,50,2,1.2),(10,38,1,1),(11,41,1,1),(12,43,1,1),(14,45,2,1.1)])
bass(7,[(2,43,2,1),(6,43,1,1),(7,55,2,1.2),(10,53,1,1.2),(11,50,1,1.1),(12,47,2,1.1),(14,45,1,1),(15,43,1,1)])
for b,r in ((10,41),(11,43),(12,45),(13,43)): bass(b,[(2,r,1,1.1),(3,r+12,1,1.3),(6,r,1,1.1),(7,r+12,1,1.3),(10,r,1,1.1),(11,r+12,1,1.3),(14,r+(2 if b<13 else 4),1,1.2),(15,r+12,1,1.2)])
# a wide chord that is always there, breathing with the kick, and short ones that answer it
OP={0:.25,1:.7,2:.3,3:.45,4:.7,5:.85,6:1.,7:1.1,8:.35,9:.9,10:1.3,11:1.4,12:1.5,13:1.5}
def bed(notes,d,o):
    out=[]
    for sd in(-1,1): out.append(sum(tone(hz(n),d,lambda t,o=o:500+1500*o*(.75+.25*np.sin(2*np.pi*t/(4*B)*1.5+sd)),.12,4,(-11*sd,4*sd,13*sd),top=26) for n in notes))
    y=np.stack(out,1); return fade2(y/abs(y).max())
def fade2(y): k=int(.02*SR); y[:k]*=np.linspace(0,1,k)[:,None]; y[-k:]*=np.linspace(1,0,k)[:,None]; return y
for b,c in CH.items():
    n=14 if hole(b,14) else 16; R.put('bed',bed(c[1:],n*S+.012,OP[b]),bar(b),.30 if b not in(8,9) else .42)
STAB={1:((2,.9),(5,.6),(10,.9),(13,.5)),4:((3,.8),(6,.6),(11,.8)),5:((3,.8),(6,.6),(10,.7),(13,.6)),6:((2,.9),(5,.6),(10,.9),(13,.6)),7:((2,.9),(5,.6),(8,.5),(10,.9)),10:((0,1),(3,.7),(6,.9)),11:((3,.9),(6,.7),(10,.9)),12:((0,1),(3,.7),(6,.9),(11,.8)),13:((3,.9),(6,.7),(10,.9))}
for b,q in STAB.items():
    for s,v in q: hole(b,s) or R.put('chop',chop([x+(12 if b>9 else 0) for x in CH[b][1:]],S*(1.3 if s%4==2 else .7),.6+.3*(b>5)),bar(b,s),.36*v)
R.put('chop',st(chop([57,60,64,67,72],.35,1.4)),bar(4),.55); R.put('chop',st(chop([60,64,67,69,76],.4,1.5)),bar(10),.6); R.put('chop',st(chop([60,64,67,71,76],.4,1.6)),bar(12),.65)
# the tune. it rests where the picture plays: eyes, typing, hops, letters, icons
def hook(b,q,o=1.,lev=1.,v=0):
    for s,n in q:
        if hole(b,s): continue
        R.put('hook',rubber(n,.36,o),bar(b,s),.42*lev,-.2 if s%4 else .2)
        if v: R.put('vox',vow(n if n<76 else n-12,.2,('ao','ea','oa')[(s+b)%3]),bar(b,s),.17*v,(.35,-.35)[s%2])
hook(1,[(6,74),(8,72),(11,69),(14,67)],.8); hook(3,[(9,69),(10,71),(12,74)],.6,.7)
hook(5,[(11,76),(12,74),(14,71)],1.,.9); hook(7,[(0,69),(2,72),(9,74),(11,76),(13,74),(14,71)],1.1,1.,.6)
hook(8,[(4,69),(7,72),(12,76)],.4,.6); hook(9,[(2,74),(5,72),(9,76),(12,79)],.7,.7)
hook(11,[(0,74),(3,76),(5,74),(8,71),(11,69)],1.2,1.,1.); hook(12,[(2,72),(3,76),(6,79),(9,76),(11,74),(14,72)],1.3,1.05,1.1); hook(13,[(0,74),(3,71),(6,74),(9,79),(11,76)],1.3,1.05,1.1)
# where the creature jumps, one note climbs with it and is caught by the landing
for a,z,n0,n1,v in ((1.8667,2.31,62,74,.16),(6.72,7.23,81,69,.10),(18.43,18.655,64,76,.15),(22.17,22.61,67,79,.18),(26.13,26.58,79,67,.20)): R.put('slide',st(slide(n0,n1,z-a),7,.6),a,v)
T0=26.6; end=[48,55,64,67,71,74,79]; q=glow(end,D-T0-.05,1.1); R.put('pad',q*np.exp(-np.arange(len(q))/SR/1.0)[:,None],T0,.6); R.put('chop',st(chop(end[1:],.35,1.5)),T0,.55); y=bassline(36,3.1,.5); R.put('bass',y*np.linspace(1,0,len(y))**1.6,T0,.8); R.put('kick',K,T0,1.)
hook(14,[(0,76),(2,74)],1.,.8)
b=R.b; duck=R.duck(R.kicks,.66,.02,.12); wide=lambda x,k:(lambda m,d:np.stack([m+d,m-d],1))((x[:,0]+x[:,1])/2,k*filt((x[:,0]-x[:,1])/2,'hp',250)); hp=lambda x,f:np.stack([filt(x[:,c],'hp',f) for c in(0,1)],1)
hk=b['hook']+b['vox']; mus=hk+.5*pong(hk,3*S,.42)+b['chop']*duck**.4+wide(b['bed'],1.5)*duck+b['pad']+b['slide']
mus=hp(mus,190); e=hp(mus,1800); mus=mus+.5*e                      # a little more light on top
drum=b['drum']+.8*b['hat']; send=.32*b['chop']+.25*hk+.4*b['claw']+.22*b['drum']+.10*b['hat']+.35*b['slide']
low=b['kick']*.47+b['bass']*.58*(duck**.9)
x=low+1.25*wide(mus,.72)+1.45*wide(drum,.55)+1.6*b['claw']+wide(.36*hall(send,.95,350,8500),.9)
print({k:round(float(20*np.log10(np.sqrt((v**2).mean())+1e-9)),1) for k,v in dict(b,mus=mus).items()})
x=np.tanh(x*.9)/.9
for _ in range(3): x*=10**((-14-loudness(x))/20); x=limit(x,.84)
k=int(.25*SR); x[-k:]*=np.linspace(1,0,k)[:,None]; OUT.mkdir(parents=True, exist_ok=True); _write(OUT / 'music.wav', x); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(OUT / 'music.wav'), str(OUT / 'music.flac')], check=True); (OUT / 'music.wav').unlink()
(OUT / 'index.json').exists() or (OUT / 'index.json').write_text(json.dumps(dict(music=dict(by='hand', score=10, wrong=[]), sounds={})))
