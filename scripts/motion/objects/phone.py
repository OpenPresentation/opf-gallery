from studio import *
W,D=3.3,1.62
back=group('Back'); slab('back glass',W,D,.26,0,.03,PAINT,parent=back,bevel=.01)
slab('camera island',.62,.62,.14,-.045,.0,PAINT,parent=back,at=(-W/2+.45,D/2-.45,0),bevel=.015)
coil=group('Charging coil',at=(0,0,.032)); 
for i in range(9): tube('turn',0,.01,.24+i*.035,.262+i*.035,COPPER,parent=coil,at=(.35,0,0),bevel=.003)
fr=group('Frame',at=(0,0,.03)); frame('band',rounded(W+.02,D+.02,.27),rounded(W-.07,D-.07,.225),0,.17,ALU,parent=fr,bevel=.02); slab('mid plate',W-.06,D-.06,.23,.015,.03,DARK,parent=fr,bevel=0)
for x in(.25,.55): box('button',(.22,.03,.055),ALU,at=(x,-D/2-.015,.085),parent=fr,bevel=.012)
bat=group('Battery',at=(0,0,.062)); slab('cell',1.72,.92,.06,0,.09,BLACK,parent=bat,at=(.35,-.24,0),bevel=.02); slab('label',1.3,.5,.03,.09,.092,PALE,parent=bat,at=(.35,-.24,0),bevel=0); box('tab',(.12,.2,.03),COPPER,at=(-.56,-.24,.05),parent=bat,bevel=.006)
pcb=group('Logic board',at=(0,0,.062)); BOARD=mat('Board','#0B4A3C',.1,.45,.1); import random; random.seed(2)
slab('long board',2.2,.42,.05,0,.025,BOARD,parent=pcb,at=(.38,.48,0),bevel=.004); slab('head board',.78,1.4,.06,0,.025,BOARD,parent=pcb,at=(-1.15,0,0),bevel=.004)
box('processor',(.36,.32,.045),DARK,at=(-.35,.48,.048),parent=pcb,bevel=.008); box('memory',(.3,.26,.045),BLACK,at=(.08,.48,.048),parent=pcb,bevel=.008); box('modem',(.24,.24,.045),STEEL,at=(.44,.48,.048),parent=pcb,bevel=.008)
for i in range(26): box('small part',(.04,.06,.03),random.choice([CARD,DARK,STEEL,GOLD]),at=(.68+(i%9)*.08,.36+(i//9)*.11,.04),parent=pcb,bevel=.004)
for y in(-.45,-.2): box('module',(.4,.18,.05),STEEL,at=(-1.15,y,.05),parent=pcb,bevel=.01)
cams=group('Cameras',at=(0,0,.062))
for x,y in((-1.35,.51),(-1.35,.2),(-1.05,.355)): rod('barrel',.0,.1,.125,DARK,parent=cams,at=(x,y,.02),bevel=.01); tube('ring',.095,.125,.075,.118,STEEL,parent=cams,at=(x,y,.02),bevel=.006); rod('lens',.09,.108,.074,GLASS,parent=cams,at=(x,y,.02),bevel=.006)
scr=group('Screen',at=(0,0,.2)); slab('panel',W-.02,D-.02,.25,0,.03,BLACK,parent=scr,bevel=.008)
def flat(n,c,e=0): return mat(n,c,0,.6,0,e)
bg=flat('Screen ground','#0D3B3F'); slab('ground',W-.13,D-.13,.2,.03,.0325,bg,parent=scr,bevel=0)
tone=[flat('Tile 1','#14B38C'),flat('Tile 2','#8FD0BE'),flat('Tile 3','#F2B56B'),flat('Tile 4','#F8F5EF'),flat('Tile 5','#2F7F8C')]
# the picture on the screen, read with the camera end up: x runs down the page
def tile(x,y,w,h,m,z=0): slab('tile',w,h,min(.06,w/2.2,h/2.2),.0325,.0345+z,m,parent=scr,at=(x,y,0),bevel=0)
tile(-1.18,.28,.09,.62,tone[3]); tile(-1.0,.38,.055,.42,tone[1]); tile(-.48,0,.72,1.2,tone[0])
for i,h in enumerate((.18,.3,.25,.4,.52)): tile(-.2-h/2,-.42+i*.21,h,.12,tone[3],.002)
for i in range(2):
    for j in range(2): tile(.24+i*.6,-.31+j*.62,.52,.56,tone[(1,4,2,1)[i*2+j]])
tile(1.32,0,.05,.55,tone[3]); rod('front camera',.0325,.035,.04,BLACK,parent=scr,at=(-1.47,0,0),n=32,bevel=0)
P={back:(0,0),coil:(.34,.26),fr:(.7,.22),bat:(1.08,.17),pcb:(1.08,.15),cams:(1.36,.11),scr:(1.78,.02)}; home={o:o.location.copy() for o in P}
LIFT=.05
def pose(t):
    for o,(h,d) in P.items(): o.location=home[o]+Vector((0,0,LIFT+h*seg(t,.06+d,.68+d)))
film=Film('phone',list(P),pose,lambda t:(-36+18*io(t),30-6*io(t)),exposure=-.3,floor=0)
