from studio import *
import json
polys=json.load(open(__file__.replace('globe.py','land-110m.json'))); R=1.25
def unwrapped(r):
    """an outline that crosses the date line goes on past 180 degrees, instead of running back around the world"""
    out=[r[0]]; turn=0
    for (a,_),(b,y) in zip(r,r[1:]):
        turn+=-360 if b-a>180 else 360 if a-b>180 else 0; out.append((b+turn,y))
    return r if abs(out[-1][0]-out[0][0])>180 else out
polys=[[unwrapped(r) for r in p] for p in polys]
def inside(x,y):
    return any(within(x+turn,y) for turn in(-360,0,360))
def within(x,y):
    c=False
    for p in polys:
        for r in p:
            for (x1,y1),(x2,y2) in zip(r,r[1:]+r[:1]):
                if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
stand=group('Stand'); H0=1.78; tiltA=math.radians(23.4)
rev('foot',[(0,.001),(0,.66),(.04,.7),(.09,.68),(.14,.34),(.2,.12),(.2,.001)],DARK,parent=stand,bevel=.008); rod('post',.18,H0-R-.19,.055,ALU,parent=stand)
arc=[];c=48; n=16
for i in range(c+1):
    a=math.radians(-90)+tiltA*-1+math.pi*(i/c)-0.0; o=[]
    # the arm runs round the globe from the south pole to the north pole
    for y,r in rounded(.12,.07,.02,3): o.append(((R+.13+r)*math.cos(a),y,(R+.13+r)*math.sin(a)))
    arc.append(o)
loft('meridian arm',arc,ALU,parent=stand,at=(0,0,H0))
axis=Vector((-math.sin(-tiltA)*1,0,math.cos(tiltA)))
for s in(-1,1):
    k=rod('pin',R-.03,R+.2,.035,STEEL,parent=stand); k.matrix_basis=Matrix.Translation((0,0,H0))@Matrix.Rotation(tiltA+(0 if s>0 else math.pi),4,'Y')
    k=rod('knob',R+.17,R+.25,.075,COPPER,parent=stand); k.matrix_basis=Matrix.Translation((0,0,H0))@Matrix.Rotation(tiltA+(0 if s>0 else math.pi),4,'Y')
rod('collar',H0-R-.24,H0-R-.13,.1,ALU,parent=stand)
earth=group('Globe',at=(0,0,H0)); ball('sea',R,PAINT,parent=earth,seg=160)
# land: raised studs on an even spiral
N=9000; bm=bmesh.new(); r0=.0195; k=0
for i in range(N):
    z=1-(2*i+1)/N; lon=math.degrees((i*2.399963)%TAU)-180; lat=math.degrees(math.asin(z))
    if not inside(lon,lat): continue
    p=Vector((math.cos(math.radians(lat))*math.cos(math.radians(lon)),math.cos(math.radians(lat))*math.sin(math.radians(lon)),z)); u=p.orthogonal().normalized(); v=p.cross(u); k+=1; rings=[]
    for h,q in((0,1),(.018,1),(.024,.78)): rings.append([bm.verts.new(p*(R-.002+h)+(u*math.cos(TAU*j/14)+v*math.sin(TAU*j/14))*r0*q) for j in range(14)])
    for a,b in zip(rings,rings[1:]):
        for j in range(14): bm.faces.new((a[j],a[(j+1)%14],b[(j+1)%14],b[j]))
    bm.faces.new(rings[-1])
print('LAND',k); me=bpy.data.meshes.new('land'); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); me.materials.append(WHITE); o=bpy.data.objects.new('land',me); C.objects.link(o); o.parent=earth
for la in(-60,-30,0,30,60):
    q=math.radians(la); rev('parallel',[(R*math.sin(q)-.004,R*math.cos(q)-.002),(R*math.sin(q)-.004,R*math.cos(q)+.004),(R*math.sin(q)+.004,R*math.cos(q)+.004),(R*math.sin(q)+.004,R*math.cos(q)-.002)],PALE,parent=earth,n=160)
def pose(t): earth.matrix_basis=Matrix.Translation((0,0,H0))@Matrix.Rotation(tiltA,4,'Y')@Matrix.Rotation(TAU*t+math.radians(-95),4,'Z')
film=Film('globe',[stand,earth],pose,lambda t:(8,14),frames=240,back=False,action='turn',exposure=-.35,fill=(.8,.82))
