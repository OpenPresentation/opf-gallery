from studio import *
W,D=3.6,2.2
tray=group('Tray'); slab('base',W+.2,D+.2,.16,0,.06,ALU,parent=tray,bevel=.015); frame('wall',rounded(W+.2,D+.2,.16),rounded(W+.02,D+.02,.09),.05,.62,PAINT,parent=tray,bevel=.02)
for x in(-1.35,-.45,.45,1.35):
    for s in(-1,1): box('mount',(.34,.16,.12),PAINT,at=(x,s*(D/2+.17),.12),parent=tray,bevel=.03); rod('mount bolt',.17,.215,.045,STEEL,parent=tray,at=(x,s*(D/2+.18),0),n=6,bevel=.006)
plug=box('plug',(.16,.62,.26),DARK,at=(W/2+.17,0,.34),parent=tray); 
for y in(-.17,.17): rod('pin',W/2+.24,W/2+.32,.07,COPPER,'x',parent=tray,at=(0,y,.34))
cool=group('Cooling plate'); slab('plate',W-.1,D-.1,.08,.07,.11,ALU,parent=cool,bevel=.01)
pts=[]
for i in range(6):
    y=-.85+i*.34; e=1.45 if i%2==0 else -1.45; pts+=[(-e,y,.125),(-e*.5,y,.125),(e*.5,y,.125),(e,y,.125)]+([(e*1.1,y+.17,.125)] if i<5 else [])
cable('pipe',pts,.032,COPPER,cool)
mods=[]
for i in range(4):
    g=group(f'Module {i+1}',at=(-1.32+.88*i,0,.17)); mods.append(g); box('frame',(.82,2.02,.05),DARK,at=(0,0,.0),parent=g,bevel=.012)
    cell=None
    for a in range(5):
        for b in range(12):
            p=(-.31+a*.155,-.88+b*.16,.02)
            if cell is None: cell=rod('cell',0,.34,.071,PAINT,parent=g,at=p,n=24,bevel=.012); cap=rod('cap',.335,.355,.045,STEEL,parent=g,at=p,n=20,bevel=.004)
            else: copy(cell,p); copy(cap,p)
bus=group('Copper bars',at=(0,0,.53))
for i in range(4):
    for k in range(3): box('bar',(.1,1.9,.018),COPPER,at=(-1.32+.88*i-.232+k*.232,0,.012),parent=bus,bevel=.006)
for i in range(3): box('link',(.42,.12,.02),COPPER,at=(-.88+.88*i,(-1)**i*.86,.03),parent=bus,bevel=.006)
lid=group('Lid',at=(0,0,.62)); slab('top',W+.2,D+.2,.16,0,.07,PAINT,parent=lid,bevel=.02)
for i in range(5): slab('rib',.5,D-.5,.1,.06,.095,PAINT,parent=lid,bevel=.014,at=(-1.4+.7*i,0,0))
for x in[-1.6,-.8,0,.8,1.6]:
    for s in(-1,1): rod('lid bolt',.07,.1,.04,STEEL,parent=lid,at=(x,s*(D/2+.02),0),n=6,bevel=.005)
home={o:o.location.copy() for o in[tray,cool,*mods,bus,lid]}
up={tray:(0,0),cool:(.5,.24),bus:(1.75,.1),lid:(2.45,0)}
def pose(t):
    for o in home:
        h,d=up.get(o,(1.08,.17)); o.location=home[o]+Vector((0,0,h*seg(t,.06+d,.70+d)))
    for i,m in enumerate(mods): m.location.x=home[m].x+(i-1.5)*.16*seg(t,.3,.92)
film=Film('battery',list(home),pose,lambda t:(-34+14*io(t),24-2*io(t)),exposure=-.55)
