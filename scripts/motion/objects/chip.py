from studio import *
# a processor on its board
board=group('Circuit board'); BOARD=mat('Board','#0B4A3C',.1,.45,.3); slab('pcb',4.2,3.0,.1,0,.08,BOARD,parent=board,bevel=.01)
for x in(-1.95,1.95):
    for y in(-1.35,1.35): tube('hole',.07,.092,.045,.085,GOLD,parent=board,at=(x,y,0),n=32,bevel=.003)
import random; random.seed(4)
for i in range(17):
    y=-1.28+i*.16
    if abs(y)<.0: continue
    for s in(-1,1): box('track',(.62,.022,.006),GOLD,at=(s*1.42,y,.083),parent=board,bevel=.001)
for i in range(9):
    for s in(-1,1): 
        box('capacitor',(.09,.15,.07),CARD if i%3 else DARK,at=(-1.0+i*.25,s*1.28,.115),parent=board,bevel=.012)
for s in(-1,1):
    for i in range(3): box('memory',(.36,.62,.09),BLACK,at=(s*1.78,-.8+i*.8,.125),parent=board,bevel=.012)
sock=group('Socket',at=(0,0,.08)); frame('rim',rounded(2.1,2.1,.08),rounded(1.72,1.72,.03),0,.16,BLACK,parent=sock,bevel=.012); slab('bed',1.75,1.75,.03,0,.03,DARK,parent=sock,bevel=0)
pin=None
for a in range(20):
    for b in range(20):
        p=(-.76+a*.08,-.76+b*.08,.03)
        if pin is None: pin=rod('contact',0,.035,.018,GOLD,parent=sock,at=p,n=10,bevel=.004)
        else: copy(pin,p)
sub=group('Substrate',at=(0,0,.115)); slab('sheet',1.68,1.68,.04,0,.07,PAINT,parent=sub,bevel=.006)
pad=None
for a in range(20):
    for b in range(20):
        p=(-.76+a*.08,-.76+b*.08,-.004)
        if pad is None: pad=rod('pad',0,.005,.026,GOLD,parent=sub,at=p,n=12,bevel=0)
        else: copy(pad,p)
for i in range(10):
    for s in(-1,1): box('small part',(.05,.08,.035),CARD,at=(s*.72,-.6+i*.133,.087),parent=sub,bevel=.006)
die=group('Silicon die',at=(0,0,.187)); SIL=mat('Silicon','#1C3142',.2,.35); slab('die',.94,.82,.01,0,.05,SIL,parent=die,bevel=.003)
tones=[mat(f'Circuit {i}',c,.25,.4) for i,c in enumerate(('#2F6F7F','#3E8C7C','#6D5B93','#8A6C4D','#2B5570'))]
def split(x0,y0,x1,y1,d):
    if d==0 or (x1-x0)*(y1-y0)<.012:
        box('block',(x1-x0-.012,y1-y0-.012,.004),random.choice(tones),at=((x0+x1)/2,(y0+y1)/2,.0515),parent=die,bevel=0); return
    k=random.uniform(.35,.65)
    if (x1-x0)>(y1-y0): m=x0+(x1-x0)*k; split(x0,y0,m,y1,d-1); split(m,y0,x1,y1,d-1)
    else: m=y0+(y1-y0)*k; split(x0,y0,x1,m,d-1); split(x0,m,x1,y1,d-1)
split(-.45,-.39,.45,.39,5)
lid=group('Heat spreader',at=(0,0,.187)); slab('brim',1.52,1.52,.08,0,.09,ALU,parent=lid,bevel=.012); slab('top',1.26,1.26,.1,.07,.17,ALU,parent=lid,bevel=.025)
sink=group('Cooler',at=(0,0,.36)); slab('foot',1.7,1.7,.06,0,.12,COPPER,parent=sink,bevel=.015)
fin=None
for i in range(22):
    y=-.86+i*.0819
    if fin is None: fin=box('fin',(1.9,.022,.5),ALU,at=(0,y,.37),parent=sink,bevel=.004)
    else: copy(fin,(0,y,.37))
for x in(-.55,0,.55): 
    for y in(-.4,.4): rod('heat pipe',.1,.64,.05,COPPER,parent=sink,at=(x,y,0),n=32,bevel=.01)
box('crown',(1.94,1.8,.05),PAINT,at=(0,0,.645),parent=sink,bevel=.015)
P={board:(0,0),sock:(.32,.26),sub:(.78,.2),die:(1.2,.14),lid:(1.58,.07),sink:(2.02,0)}; home={o:o.location.copy() for o in P}
def pose(t):
    for o,(h,d) in P.items(): o.location=home[o]+Vector((0,0,h*seg(t,.06+d,.66+d)))
film=Film('chip',list(P),pose,lambda t:(-32+16*io(t),23+1*io(t)),exposure=-.35)
