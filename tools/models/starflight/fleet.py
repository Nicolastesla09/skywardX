"""Run blender -b -t 2 -P tools/models/starflight/fleet.py from repo root.
One welded draw mesh per vessel. Y up, bow -Z. Model units normalised for the chase camera.
"""
import math, sys, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'tools/models/journey'))
from lib import lin, split_normals, occlusion, write_skm, ellipsoid, np
from ship import Mesh, loft, EMIT, LAMP, METAL, GLASS

OUT = ROOT / "assets/starflight/fleet"
coal, steel, pearl, gold = [lin(*rgb) for rgb in [(39,49,58),(84,99,109),(185,196,199),(202,135,63)]]
frost, warm = lin(116,219,255), lin(255,182,93)
pi = math.pi

def shell(rows, paint, mat=0, sides=10, exponent=.57):
    # z, x, y, half span, half depth. Parallel sections, even on swept fins.
    a=np.arange(sides)*2*pi/sides
    def curve(f): return np.sign(f)*np.abs(f)**exponent
    rings=np.array([np.stack([x+w*curve(np.cos(a)),y+h*curve(np.sin(a)),z+0*a],1)
                    for z,x,y,w,h in rows])
    v,t,_,_=loft(rings)
    model.add(v,t,paint,mat)

def bar(x,y,z,w,h,l,c,mat=0):
    shell([(z+d*l,x,y,w*.5,h*.5) for d in (-.5,.5)],c,mat,8,.28)

def ring(x,y,z,r,w,d,c,mat=0,count=44,start=0,end=2*pi):
    # Solid arc with a chamfer on each lip.
    arcs=np.linspace(start,end,count+1)
    pts=np.array([[(x+(r+w*u)*math.cos(a),y+(r+w*u)*math.sin(a),z+d*v)
                   for u,v in [(-1,-.72),(-.75,-1),(.75,-1),(1,-.72),(1,.72),(.75,1),(-.75,1),(-1,.72)]]
                  for a in arcs])
    v,t,_,_=loft(pts,caps=end-start<2*pi-.0001)
    model.add(v,t,c,mat)

def drive(x,y,z,r):
    shell([(z+a*r,x,y,b*r,b*r) for a,b in [(-4,.6),(-3,1.12),(-1,1.08),(-.4,.82),(-.06,.86)]],coal,METAL,20,1)
    for j in range(5):
        ring(x,y,z-r*(.15+j*.23),r*(.93+.055*j),.085*r,.055*r,gold if j==1 else steel,METAL,20)
    ring(x,y,z-.06,r*.67,.08*r,.045,frost,EMIT,20)
    shell([(z-.08,x,y,r*.61,r*.61),(z,x,y,r*.55,r*.55)],frost,EMIT,20,1)
    engines.append([x,y,z])

def windows(x,y,begin,n,pitch=.24):
    for j in range(n):
        if j%7 not in (2,6):
            bar(x,y,begin+pitch*j,.04,.052,pitch*(.42 if j%3 else .74),warm if j%3 else frost,LAMP)

def elytra():
    # Streamlined lifting capsule with a dark ventral heat shield and paired shells.
    stations=[(-8,.05),(-7.4,.5),(-6,1.02),(-4,1.45),(-1,1.83),(2,1.98),(5,1.74),(7,1.34)]
    shell([(z,0,0,r,r*.83) for z,r in stations],coal,METAL,28,.91)
    for s in [-1,1]:
        for i in range(1,7):
            a,b=stations[i:i+2]
            shell([(z,s*r*.46,r*.19,r*.55,r*.67) for z,r in [(a[0]+.022,a[1]),(b[0]-.022,b[1])]],pearl,0,16,.89)
        shell([(z,s*r,.02,r*.018,.06) for z,r in stations[1:]],gold,METAL)
        shell([(1,s*1.7,.0,.09,.23),(5,s*2.12,-.19,1.02,.2),(6.8,s*2.48,-.22,1.21,.09)],steel)
    model.add(*ellipsoid((0,1.06,-4.2),.79,.58,1.69,28,14),lin(23,67,82),GLASS)
    drive(0,0,7.75,1.16)

def cruiser(index):
    shell([(-11,0,0,.15,.16),(-9,0,0,1,.51),(-3,0,0,1.58,.94),
           (4,0,0,1.85,1.14),(8,0,0,1.36,.85)],coal,METAL,16)
    # Dorsal command decks, ventilated keel, ribbed flanks and recessed galleries.
    for k in range(4):
        y=1.05+k*.26
        bar(0,y,1.4+.47*k,2.68-.41*k,.21,8.9-1.86*k,steel if k!=3 else pearl)
        for s in [-1,1]:
            windows(s*(1.28-.2*k),y-.11,-2.8+1.42*k,32-7*k)
    for s in [-1,1]:
        for j in range(13):
            z=-9+j*1.25
            w=.65+.93*math.sin(.28+j*.18)
            shell([(z,s*w,.19,.57*w,.34*w),(z+.42,s*(w+.18),.19,.61*w,.51*w),
                   (z+1.22,s*(w+.28),.12,.53*w,.45*w)],pearl if j%5 else steel)
            bar(s*(1.6*w+.19),.05,z+.7,.085,.085,.98,gold if j%4 else frost,0 if j%4 else LAMP)
            bar(s*.49,-.76,z+.36,.6,.41,.97,steel)
        for j in range(4):
            bar(s*(.28+.1*j),2.11,2.9+.39*j,.07,.47+.42*j,.11,steel)
        bar(s*.58,2.98,4.07,.075,.09,.09,warm,LAMP)
        # Separate outriggers with armour belts. Class-specific silhouette.
        span=[2.1,4.2,2.52][index]
        for sign in [-1,1]:
            bar(s*span*.64,-.1,sign*1.9+1,span*1.03,.7,1.7,steel)
        shell([(-7,s*span*.63,0,.08,.09),(-2,s*span,.16,.68,.72),
               (5,s*span,.12,.87,.94),(8.1,s*span,0,.82,.82)],steel,METAL)
        for j in range(7):
            z=-2+j*1.25
            bar(s*span,.97,z,.98,.18,1.15,pearl if j!=3 else gold)
            bar(s*(span+.8),.25,z,.16,.95,1.07,coal)
            bar(s*(span+.91),.36,z,.06,.1,.69,frost,LAMP)
        drive(s*span,0,9,.84)
        if index==0:
            for j in range(4):
                z=j*1.6-4
                shell([(z,s*2.02,.07,.24,.27),(z+1.2,s*3,.21,1.18,.62),
                       (z+3.4,s*3.74,.54,.58,.17)],steel if j%2 else pearl)
        if index==1:
            for j in range(6):
                z=-4.2+1.47*j
                shell([(z,s*1.25,.42,.32,.49),(z+1,s*3.6,.15,1.93,.36),
                       (z+3.15,s*6.4,.85,.94,.19),(z+4.14,s*(7.3-.15*j),1.91,.23,.12)],
                      gold if j==1 else pearl)
        if index==2:
            drive(s*1.1,-.51,8.35,.84)
    if index==2:
        for z,r in [(-3.6,3.15),(4.1,4.12)]:
            ring(0,0,z,r,.21,.43,coal,METAL,80)
            ring(0,0,z+.43,r,.048,.025,frost,LAMP,80)
            for j in range(20):
                a=j*pi/10
                ring(0,0,z,r+.23,.11,.46,gold if j%5==0 else pearl,METAL,5,a+.02,a+.3)
                if j%5==0:
                    bar(math.cos(a)*r/2,math.sin(a)*r/2,z,.19 if j%10 else r,.19 if j%10==0 else r,.37,steel)
    else:
        drive(0,-.28,8.57,.84)

rig={}
for i,name in enumerate(["nautilus","mobula","pelagos","elytra"]):
    model,engines=Mesh(),[]
    if name=="elytra": elytra()
    else: cruiser(i)
    P,N,C,U,T=split_normals(*model.data(),39)
    ao=occlusion(P,N,T,1.4,14,.76)
    C*=np.where(np.isin(U[:,0],[EMIT,LAMP]),1,np.maximum(.25,ao))[:,None]
    write_skm(OUT/(name+".skm"),P,N,C,U,T)
    rig[name]=dict(engines=engines,nozzleRadius=1.16 if i==3 else .84,triangles=len(T))
    print(name,len(P),len(T),flush=True)
(OUT/"rig.json").write_text(json.dumps(rig,indent=2)+"\n")
