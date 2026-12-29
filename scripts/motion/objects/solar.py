from studio import *
W,D=3.5,2.1; tilt=math.radians(28)
root=group('Panel'); root.rotation_euler=(tilt,0,0); root.location=(0,0,1.0)
def part(n): return group(n,root)
fr=part('Frame'); frame('rail',rounded(W+.12,D+.12,.03,3),rounded(W-.04,D-.04,.02,3),-.1,.06,ALU,parent=fr,bevel=.008); 
back=part('Back sheet'); slab('sheet',W-.05,D-.05,.02,-.03,-.015,WHITE,parent=back,bevel=0)
jb=part('Junction box'); box('box',(.5,.32,.1),BLACK,at=(0,.55,-.09),parent=jb,bevel=.02)
for s in(-1,1): cable('lead',[(s*.12,.4,-.1),(s*.2,.1,-.12),(s*.5,-.1,-.11),(s*.8,-.05,-.1)],.022,BLACK,jb); rod('plug',s*.8 if s>0 else -1.0,1.0 if s>0 else -.8,.04,PAINT,'x',parent=jb,at=(0,-.05,-.1),n=24,bevel=.01)
e1=part('Film'); slab('film',W-.05,D-.05,.02,-.012,-.004,PALE,parent=e1,bevel=0)
cells=part('Solar cells'); nx,ny=10,6; w=(W-.16)/nx; d=(D-.12)/ny; c=None;h=w/2-.012;v=d/2-.012;q=.035
out=[(-h+q,-v),(h-q,-v),(h,-v+q),(h,v-q),(h-q,v),(-h+q,v),(-h,v-q),(-h,-v+q)]
for a in range(nx):
    for b in range(ny):
        p=((a+.5-nx/2)*w,(b+.5-ny/2)*d,0)
        if c is None:
            c=prism('cell',out,-.002,.006,BLUE,parent=cells,at=p); f1=[box('finger',(.006,2*v-.01,.002),STEEL,at=(p[0]+x*h*.55,p[1],.0075),parent=cells,bevel=0) for x in(-1,0,1)]; f2=[box('line',(2*h-.02,.0022,.0015),ALU,at=(p[0],p[1]+y*v*.9,.007),parent=cells,bevel=0) for y in[k/7-1 for k in range(1,14)]]
        else:
            copy(c,p)
            for x,o in zip((-1,0,1),f1): copy(o,(p[0]+x*h*.55,p[1],.0075))
            for k,o in enumerate(f2): copy(o,(p[0],p[1]+((k+1)/7-1)*v*.9,.007))
gl=part('Glass'); slab('glass',W-.05,D-.05,.02,.022,.05,CLEAR,parent=gl,bevel=.004)
stand=group('Stand')
for s in(-1,1):
    x=s*1.25; a=Vector((x,-D/2*math.cos(tilt)*.8,1.0-D/2*math.sin(tilt)*.8-.12)); b=Vector((x,D/2*math.cos(tilt)*.8,1.0+D/2*math.sin(tilt)*.8-.12))
    for p in(a,b): rod('leg',0,p.z,.045,PAINT,parent=stand,at=(p.x,p.y,0),n=32); rod('foot',0,.05,.15,PAINT,parent=stand,at=(p.x,p.y,0),n=48)
    L=(b-a).length*1.12; r=box('rail',(.08,L,.08),PAINT,at=(a+b)/2,parent=stand,bevel=.012); r.rotation_euler=(tilt,0,0)
P={jb:(-.0,0),fr:(0,0),back:(.45,.2),e1:(.82,.14),cells:(1.25,.08),gl:(1.75,0)}
def pose(t):
    for o,(h,d) in P.items(): o.location.z=h*seg(t,.06+d,.72+d)
film=Film('solar',[stand,*P],pose,lambda t:(-30+18*io(t),16+5*io(t)),exposure=-.3)
