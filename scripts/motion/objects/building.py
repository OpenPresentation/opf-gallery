from studio import *
import random; random.seed(3)
W,D,H,N=3.0,2.0,.44,5
ground=group('Ground'); slab('plaza',W+.9,D+.9,.12,0,.05,ALU,parent=ground,bevel=.012); slab('grass',W+.6,.24,.08,.05,.07,PAINT,parent=ground,at=(0,-D/2-.27,0),bevel=.01)
for i in range(6):
    x=-1.55+i*.62; rod('trunk',.06,.2,.018,CARD,parent=ground,at=(x,-D/2-.27,0),n=12); ball('tree',.105,PAINT,at=(x,-D/2-.27,.27),parent=ground,seg=24)
F=[]
FACADE=mat('Facade glass','#1D4A5A',.25,.16,.3); LIT=mat('Lit window','#F4D9A0',0,.5,0,.5); FLOOR=mat('Floor','#D9DDDA',0,.6)
for k in range(N):
    g=group(f'Floor {k+1}',at=(0,0,.05+k*H)); F.append(g); lobby=k==0
    slab('slab',W+.06,D+.06,.05,0,.05,WHITE,parent=g,bevel=.01); slab('carpet',W-.1,D-.1,.03,.05,.054,FLOOR,parent=g,bevel=0)
    frame('glass',rounded(W-.02,D-.02,.04,2),rounded(W-.07,D-.07,.02,2),.05,H-.03,FACADE,parent=g)
    frame('head',rounded(W+.03,D+.03,.05,2),rounded(W-.09,D-.09,.02,2),H-.045,H-.004,WHITE,parent=g)
    nx,ny=12,8; post=None
    for i in range(nx+1):
        for s in(-1,1):
            p=(-W/2+.02+i*(W-.04)/nx,s*(D/2-.005),.23)
            if post is None: post=box('mullion',(.022,.045,H-.08),PAINT,at=p,parent=g,bevel=.004)
            else: copy(post,p)
    for j in range(1,ny):
        for s in(-1,1): box('mullion',(.045,.022,H-.08),PAINT,at=(s*(W/2-.005),-D/2+j*D/ny,.23),parent=g,bevel=.004)
    for _ in range(5 if not lobby else 3):
        i=random.randrange(nx); box('window',((W-.04)/nx-.03,.006,H-.12),LIT,at=(-W/2+.02+(i+.5)*(W-.04)/nx,-D/2+.004,.225),parent=g,bevel=0)
    box('core',(.55,.5,H-.09),DARK,at=(.55,.35,.05+(H-.09)/2),parent=g,bevel=.01)
    if lobby:
        box('door',(.5,.05,.3),WHITE,at=(0,-D/2-.01,.2),parent=g,bevel=.01); box('desk',(.6,.16,.14),PAINT,at=(-.5,.1,.12),parent=g,bevel=.02); box('canopy',(.8,.36,.03),PAINT,at=(0,-D/2-.16,.37),parent=g,bevel=.008)
    else:
        desk=None
        for a in range(6):
            for b in range(3):
                x,y=-1.2+a*.46,-.68+b*.46
                if abs(x-.55)<.45 and y>.0: continue
                box('table',(.3,.17,.02),CARD,at=(x,y,.15),parent=g,bevel=.004); box('table foot',(.03,.13,.09),DARK,at=(x,y,.1),parent=g,bevel=0); box('screen',(.15,.012,.08),BLACK,at=(x,y+.05,.205),parent=g,bevel=.003); box('chair',(.08,.08,.1),PAINT,at=(x,y-.13,.105),parent=g,bevel=.015)
        box('meeting room',(.02,.62,.26),PALE,at=(1.0,-.6,.18),parent=g,bevel=0); 
roof=group('Roof',at=(0,0,.05+N*H)); slab('slab',W+.08,D+.08,.05,0,.05,WHITE,parent=roof,bevel=.01); frame('edge',rounded(W+.08,D+.08,.05,3),rounded(W-.02,D-.02,.03,3),.045,.12,WHITE,parent=roof,bevel=.008)
box('plant room',(.7,.6,.22),DARK,at=(.55,.35,.16),parent=roof,bevel=.015)
for i in range(3): rod('fan',.05,.17,.13,ALU,parent=roof,at=(1.12,-.55+i*.42,0)); rod('fan hub',.17,.18,.09,DARK,parent=roof,at=(1.12,-.55+i*.42,0))
for i in range(4):
    for j in range(2): b=box('solar panel',(.36,.42,.015),BLUE,at=(-1.15+i*.42,-.45+j*.62,.13),parent=roof,bevel=.003); b.rotation_euler.x=.25
P={g:(k*.36,.26-.05*k) for k,g in enumerate(F)}; P[roof]=(N*.36+.1,0); home={o:o.location.copy() for o in P}
def pose(t):
    for o,(h,d) in P.items(): o.location=home[o]+Vector((0,0,h*seg(t,.05+d,.66+d)))
film=Film('building',[ground,*P],pose,lambda t:(-36+22*io(t),15+7*io(t)),exposure=-.3)
