"""Run blender -b -t 2 -P tools/models/starflight/fleet.py from repo root.
One welded draw mesh per vessel. Y up, bow -Z. Model units normalised for the chase camera.
"""
import math, sys, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'tools/models/journey'))
from lib import lin, split_normals, occlusion, write_skm, ellipsoid, np
from ship import Mesh, loft, EMIT, LAMP, GLASS

OUT = ROOT / "assets/starflight/fleet"
# 0 nacre, 1 flexible membrane, 2 amber ridge. The RGB channel also carries cavity shading.
coal, jade, pearl, gold = [lin(*rgb) for rgb in [(43,76,93),(64,146,153),(203,222,203),(230,166,77)]]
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

def ring(x,y,z,r,w,d,c,mat=0,count=44,start=0,end=2*pi):
    # Solid arc with a chamfer on each lip.
    arcs=np.linspace(start,end,count+1)
    pts=np.array([[(x+(r+w*u)*math.cos(a),y+(r+w*u)*math.sin(a),z+d*v)
                   for u,v in [(-1,-.72),(-.75,-1),(.75,-1),(1,-.72),(1,.72),(.75,1),(-.75,1),(-1,.72)]]
                  for a in arcs])
    v,t,_,_=loft(pts,caps=end-start<2*pi-.0001)
    model.add(v,t,c,mat)

def drive(x,y,z,r):
    shell([(z+a*r,x,y,b*r,b*r) for a,b in [(-4,.6),(-2,1.18),(-1,1.08),(-.4,.82),(-.06,.86)]],coal,1,20,1)
    for j in range(3):
        ring(x,y,z-r*(.15+j*.28),r*(.93+.055*j),.085*r,.055*r,gold if j==1 else jade,2 if j==1 else 1,20)
    ring(x,y,z-.06,r*.67,.08*r,.045,frost,EMIT,20)
    shell([(z-.08,x,y,r*.61,r*.61),(z,x,y,r*.55,r*.55)],frost,EMIT,20,1)
    engines.append([x,y,z])

def elytra():
    # Paired elytra and two swept flukes. The launch cradle stays on the deck.
    profile=[(-8,.05),(-7.4,.48),(-6,1.02),(-4,1.45),(-1,1.83),(2,1.98),(5,1.74),(7,1.34)]
    shell([(z,0,0,r,r*.84) for z,r in profile],coal,1,36,.94)
    for s in (-1,1):
        shell([(z,s*r*.39,r*.19,r*.69,r*.74) for z,r in profile],pearl,0,28,.97)
        shell([(z,s*r*1.066,r*.12,r*.036,r*.065) for z,r in profile],gold,2)
        for j in range(10):
            z=-6+j*1.09
            rows=[]
            for i in range(9):
                u=i/8
                a=u*1.64
                d=z+u*u*1.17
                r=np.interp(d,*zip(*profile))
                w=.012+.063*math.sin(pi*u)
                rows.append((d,s*r*(.39+.69*math.sin(a)),r*(.19+.74*math.cos(a)),w,w))
            shell(rows,jade,1,8)
        shell([(1,s*1.66,.0,.09,.19),(4,s*2,-.19,.86,.21),(6.6,s*2.65,.04,.62,.1),
               (7.15,s*3.21,.33,.06,.04)],jade,1,16,.96)
    model.add(*ellipsoid((0,1.13,-4.2),.73,.56,1.63,28,14),lin(23,67,82),GLASS)
    drive(0,0,7.75,1.16)

def cruiser(index):
    span=[2.1,4.2,2.52][index]
    # Full dorsal shield. The two hoops of Pelagos leave a window over its living spine.
    profile=[(-11,.07,.09),(-10,.46,.38),(-8,1.16,.72),(-5,1.75,1.13),
             (-2,2.04,1.56),(0,2.18,1.72),(2,2.23,1.76),(4,2.05,1.57),(6,1.62,1.18),(8,.94,.75)]
    zs,ws,hs=zip(*profile)
    shell([(z,0,0,w,h) for z,w,h in profile],pearl,0,40,.98)
    shell([(z,0,-.46*h,w*.89,h*.73) for z,w,h in profile],coal,1,24,.96)
    shell([(-8.7,0,.63,.04,.07),(-6,0,1.01,.83,.39),(-4,0,1.23,.67,.32),(-1.76,0,1.37,.04,.06)],coal,1,20,.97)
    model.add(*ellipsoid((0,1.11,-5.22),.58,.38,1.46,24,12),lin(26,60,84),GLASS)
    for s in (-1,1):
        for j in range(12):
            z=-6.5+.39*j
            model.add(*ellipsoid((s*.69,1.04+.097*(z+6.5),z),.048,.046,.12,8,4),warm,LAMP)
        # Swept, diminishing scales join the spine to the outer mantle.
        for j in range(12):
            z=-9.4+j*1.29
            rows=[]
            for k in range(9):
                u=k/8
                d=z+.77*u+1.24*u*u
                w=np.interp(d,zs,ws)
                h=np.interp(d,zs,hs)
                a=.14+u*1.89
                r=.018+math.sin(pi*u)**.8
                rows.append((d,s*(w+.04)*math.sin(a),h*math.cos(a),.24*r+.014,.16*r+.014))
            shell(rows,pearl if j%4 else jade,0,10,.9)
            x=rows[6]
            model.add(*ellipsoid((x[1]+s*.16,x[2],x[0]),.057,.061,.17,8,4),warm,LAMP)
        shell([(z,s*w*.987,-h*.26,w*.065,h*.064) for z,w,h in profile],gold,2,10)
        shell([(-8,s*.8,0,.035,.05),(-5,s*span*.64,-.19,span*.44,.41),
               (1,s*span*.67,-.38,span*.54,.65),(6.2,s*span*.71,-.23,span*.45,.4),
               (7.4,s*span,0,.1,.19)],coal,1,16,.94)
        shell([(-7,s*span*.61,0,.05,.09),(-3,s*span,.05,.68,.58),
               (.5,s*span,.16,.99,.96),(4,s*span,.17,1.03,1.12),
               (7,s*span,.02,.92,.96),(8.1,s*span,0,.82,.82)],jade,1,24,.98)
        for j in range(7):
            z=-3.6+j*1.31
            shell([(z,s*span,.61,.05,.06),(z+.9,s*(span+.23),.73,.79,.38),
                   (z+2.26,s*(span+.66),.54,.47,.32),(z+2.74,s*(span+.91),.3,.03,.04)],
                  pearl if j!=2 else gold,0 if j!=2 else 2,14,.96)
            for k in range(3):
                model.add(*ellipsoid((s*(span+.92),.39,z+.35*k+.63),.09,.046,.089,8,4),frost,LAMP)
        drive(s*span,0,9,.84)
        if index==0:
            for j in range(5):
                z=j*1.6-5
                shell([(z,s*1.55,.05,.24,.27),(z+1.2,s*2.88,.21,1.18,.62),
                       (z+2.65,s*3.69,.78,.64,.29),(z+3.4,s*3.74,1.14,.12,.05)],jade if j%2 else pearl,0,16,.97)
        elif index==1:
            for j in range(6):
                z=-5+1.34*j
                shell([(z,s*1.25,.42,.32,.49),(z+1,s*3.6,.15,1.93,.36),
                       (z+3.15,s*6.4,.85,.94,.29),(z+4.14,s*(7.6-.15*j),1.91,.06,.06)],
                      gold if j==1 else pearl,2 if j==1 else 0,18,.96)
        else:
            drive(s*1.1,-.51,8.35,.84)
    if index==2:
        for z,r in [(-3.9,3.49),(4.56,4.16)]:
            ring(0,0,z,r,.19,.37,jade,1,80)
            ring(0,0,z+.37,r,.036,.025,frost,LAMP,80)
            for j in range(20):
                a=j*pi/10
                # Tapered nacre on a porous, ribbed annulus.
                points=[]
                for k in range(7):
                    u=k/6
                    angle=a+u*pi/10
                    w=.056+.079*math.sin(pi*u)
                    points.append([((r+.16+w*math.cos(b))*math.cos(angle),
                                    (r+.16+w*math.cos(b))*math.sin(angle),z+.56*math.sin(b)*(.48+2.5*w)+.51*u-.245)
                                    for b in np.arange(8)*pi/4])
                v,t,_,_=loft(np.array(points))
                model.add(v,t,pearl if j%5==0 else jade,0 if j%5==0 else 1)
            for s in (-1,1):
                shell([(z-.84,s*.7,0,.09,.15),(z,s*1.94,0,r-1.87,.36),
                       (z+.61,s*1.23,0,.31,.09)],jade,1)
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
