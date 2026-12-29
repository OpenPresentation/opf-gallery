from studio import *
ch=group('Chassis',at=(0,0,.42))
for s in(-1,1): box('rail',(3.5,.09,.12),DARK,at=(.1,s*.33,0),parent=ch,bevel=.012)
for i in range(6): box('cross bar',(.08,.62,.08),DARK,at=(-1.4+i*.6,0,0),parent=ch,bevel=.01)
box('battery box',(.8,.3,.24),ALU,at=(.1,-.54,-.04),parent=ch,bevel=.03); box('battery box',(.8,.3,.24),ALU,at=(.1,.54,-.04),parent=ch,bevel=.03)
for x in(-1.2,1.15): rod('axle',-.6,.6,.05,STEEL,'y',parent=ch,at=(x,0,-.1),n=32)
box('bumper',(.08,1.2,.12),DARK,at=(1.86,0,-.03),parent=ch,bevel=.02)
for s in(-1,1): box('tail light',(.03,.16,.07),mat('Tail light','#C8372D',0,.4),at=(1.905,s*.48,-.03),parent=ch,bevel=.008)
wh=[]
def wheel(name,x,s):
    g=group(name,at=(x,s*.56,.32)); a=(-.1,.1); w=.115
    rev('tyre',[(-w,.17),(-w,.29),(-w+.03,.32),(w-.03,.32),(w,.29),(w,.17)],RUBBER,'y',parent=g,bevel=.01); rev('rim',[(-.09,.001),(-.09,.05),(-.05,.12),(-.09,.18),(.09,.18),(.05,.12),(.09,.05),(.09,.001)],ALU,'y',parent=g)
    for i in range(6): rod('nut',s*.07-.025,s*.07+.025,.016,STEEL,'y',parent=g,at=(.09*math.cos(TAU*i/6),0,.09*math.sin(TAU*i/6)),n=6,bevel=.003)
    wh.append((g,s)); return g
for x,n in((-1.2,'Front'),(1.15,'Rear')):
    for s,q in((-1,'right'),(1,'left')): wheel(f'{n} {q} wheel',x,s)
cab=group('Cab',at=(0,0,.5))
side=[(-1.92,0),(-1.93,.34),(-1.86,.52),(-1.52,1.12),(-1.40,1.2),(-.78,1.2),(-.72,1.14),(-.72,0),(-.86,0),(-.90,.06)]+[(-1.2+.37*math.cos(a),-.18+.37*math.sin(a)) for a in[math.radians(40+i*10) for i in range(11)]]+[(-1.5,.06),(-1.54,0)]
prism('body',[(x,z) for x,z in side],-.6,.6,PAINT,'y',parent=cab,bevel=.035)
def ws(u,v): a=Vector((-1.835,0,.565)); b=Vector((-1.545,0,1.075)); p=a+(b-a)*v; return p
a,b=ws(0,0),ws(0,1); n=Vector((-(b-a).z,0,(b-a).x)).normalized()
v=[]
for off in(-.01,.022):
    for p,y in((a,-.53),(a,.53),(b,.47),(b,-.47)): q=p+n*off; v.append((q.x,y,q.z))
obj('windscreen',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],GLASS,bevel=.012,parent=cab)
for s in(-1,1):
    prism('side window',[(-1.68,.6),(-1.44,1.04),(-.9,1.04),(-.9,.6)],*sorted((s*.59,s*.612)),GLASS,'y',parent=cab,bevel=.008); box('handle',(.14,.02,.03),STEEL,at=(-.98,s*.615,.48),parent=cab,bevel=.006)
    box('lamp',(.03,.24,.1),WHITE,at=(-1.93,s*.42,.27),parent=cab,bevel=.012); box('mirror arm',(.03,.14,.03),DARK,at=(-1.68,s*.66,.66),parent=cab,bevel=.006); box('mirror',(.05,.09,.22),DARK,at=(-1.69,s*.73,.7),parent=cab,bevel=.015)
box('grille',(.03,.7,.14),DARK,at=(-1.93,0,.14),parent=cab,bevel=.012)
bed=group('Load floor',at=(0,0,.5)); box('floor',(2.5,1.24,.07),ALU,at=(.62,0,.02),parent=bed,bevel=.012)
load=group('Parcels',at=(0,0,.56)); import random; random.seed(8)
x=-.5
for w in(.52,.44,.56,.4,.4):
    y=-.56
    for d in random.choice([(.5,.58),(.6,.48),(.36,.36,.36)]):
        z=0
        for h in random.choice([(.4,.3),(.3,.26,.22),(.52,.26),(.34,.4)]):
            box('parcel',(w-.03,d-.03,h-.006),CARD,at=(x+w/2,y+d/2,z+h/2),parent=load,bevel=.012); box('tape',(.05,d-.026,h-.002),PALE,at=(x+w/2,y+d/2,z+h/2),parent=load,bevel=.01); z+=h
        y+=d+.02
    x+=w
body=group('Cargo box',at=(0,0,.565)); BW,BD,BH=2.5,1.26,1.26; T=.03
slab('roof',BW,BD,.05,BH-.03,BH,WHITE,parent=body,at=(.62,0,0),bevel=.01)
for s in(-1,1): box('side',(BW,T,BH-.02),WHITE,at=(.62,s*(BD/2-T/2),BH/2-.01),parent=body,bevel=.008); box('stripe',(BW-.24,.006,.3),PAINT,at=(.62,s*(BD/2+.002),.36),parent=body,bevel=.002); box('stripe thin',(BW-.24,.006,.05),PALE,at=(.62,s*(BD/2+.002),.58),parent=body,bevel=.002)
box('front wall',(T,BD-.02,BH-.02),WHITE,at=(-.63+T/2,0,BH/2-.01),parent=body,bevel=.006)
for y in(-1,1):
    for x in(-.62,1.86): box('corner',(.05,.05,BH),ALU,at=(x,y*(BD/2-.015),BH/2),parent=body,bevel=.012)
box('door',(T,BD-.06,BH-.05),WHITE,at=(1.86,0,BH/2),parent=body,bevel=.008)
mv={cab:((-.95,0,0),.1),body:((0,0,1.32),0),load:((0,0,.22),.2),bed:((0,0,.12),.24)}
for g,s in wh: mv[g]=((-.0,s*.5,0),.16)
home={o:o.location.copy() for o in[ch,*mv]}
def pose(t):
    for o,(v,d) in mv.items(): o.location=home[o]+Vector(v)*seg(t,.05+d,.66+d)
film=Film('truck',list(home),pose,lambda t:(-38+16*io(t),14+4*io(t)),exposure=-.3)
