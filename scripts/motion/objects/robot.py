from studio import *
base=group('Base'); slab('plate',1.25,1.25,.12,0,.08,DARK,parent=base,bevel=.015); rev('foot',[(.08,.001),(.08,.5),(.2,.5),(.42,.4),(.42,.001)],PAINT,parent=base,bevel=.02)
for x in(-.5,.5):
    for y in(-.5,.5): rod('bolt',.08,.13,.055,STEEL,parent=base,at=(x,y,0),n=6,bevel=.008)
tur=group('Turret',at=(0,0,.42)); rod('ring',0,.05,.41,STEEL,parent=tur); rod('drum',.05,.3,.4,PAINT,parent=tur,bevel=.03)
for s in(-1,1): prism('cheek',[(-.3,.2),(.3,.2),*[(.27*math.cos(a),.56+.27*math.sin(a)) for a in[i*math.pi/20 for i in range(21)]]],s*.27-.06,s*.27+.06,PAINT,'y',parent=tur,bevel=.02)
rod('motor',-.62,-.33,.2,DARK,'y',parent=tur,at=(0,0,.56),bevel=.025); rod('axle cap',.33,.38,.17,STEEL,'y',parent=tur,at=(0,0,.56))
SH=.42+.56; L1,L2,T=1.35,1.2,.62
def capsule(r0,r1,L): return [(r0*math.cos(a),r0*math.sin(a)) for a in[math.pi/2+i*math.pi/20 for i in range(21)]]+[(L+r1*math.cos(a),r1*math.sin(a)) for a in[-math.pi/2+i*math.pi/20 for i in range(21)]]
a1=group('Upper arm'); prism('beam',capsule(.24,.18,L1),-.17,.17,PAINT,'y',parent=a1,bevel=.035); prism('inlay',capsule(.1,.08,L1-.5),-.185,.185,DARK,'y',parent=a1,at=(.25,0,0),bevel=.01)
rod('elbow',-.3,.3,.15,STEEL,'y',parent=a1,at=(L1,0,0)); 
a2=group('Forearm'); 
for s in(-1,1): prism('ear',capsule(.21,.17,.34),s*.24-.05,s*.24+.05,PAINT,'y',parent=a2,bevel=.015)
rod('elbow motor',-.52,-.29,.17,DARK,'y',parent=a2,bevel=.02)
box('neck',(.2,.58,.34),PAINT,at=(.42,0,0),parent=a2,bevel=.04); rev('tube',[(.48,.001),(.48,.2),(.62,.19),(L2-.16,.12),(L2-.16,.001)],PAINT,'x',parent=a2,bevel=.015); rod('band',.7,.76,.187,DARK,'x',parent=a2)
rod('wrist',-.17,.17,.15,DARK,'y',parent=a2,at=(L2,0,0),bevel=.03); box('fork',(.2,.2,.2),PAINT,at=(L2-.12,0,0),parent=a2,bevel=.04)
cable('hose',[(-.05,.2,.2),(.3,.31,.32),(.75,.18,.27),(1.02,.1,.16)],.028,BLACK,a2)
tool=group('Tool'); rod('stem',-.2,-.05,.1,STEEL,parent=tool); rod('flange',-.26,-.18,.16,DARK,parent=tool); box('gripper body',(.5,.26,.12),PAINT,at=(0,0,-.31),parent=tool,bevel=.025)
fing=[]
for i,s in enumerate((-1,1)):
    g=group(f'Finger {i+1}'); fing.append(g); box('slide',(.1,.2,.06),STEEL,at=(0,0,-.39),parent=g,bevel=.01); box('jaw',(.05,.18,.34),DARK,at=(s*.0,0,-.56),parent=g,bevel=.012)
part=group('Parcel'); B=.42; box('body',(B,B,B),CARD,at=(0,0,B/2),parent=part,bevel=.012); box('tape',(B+.004,.08,B+.004),PALE,at=(0,0,B/2),parent=part,bevel=.01)
R0=1.55; A0,A1=math.radians(-150),math.radians(-28); pads=[]
for i,a in enumerate((A0,A1)):
    g=group(f'Table {i+1}',at=(R0*math.cos(a),R0*math.sin(a),0)); g.rotation_euler.z=a; pads.append(g); h=.34 if i else .14; slab('top',.78,.78,.08,h-.06,h,ALU,parent=g,bevel=.012); rod('post',0,h-.05,.1,DARK,parent=g); rod('foot',0,.03,.26,DARK,parent=g)
Z=(.14,.34)
def pose(t):
    turn=A0+(A1-A0)*seg(t,.34,.80); up=.62
    z0=Z[0]+.2; z1=Z[1]+.2; down0=seg(t,.02,.20); lift=seg(t,.27,.46); low=seg(t,.70,.88)
    z=(z0+up*(1-down0)) if t<.25 else z0+(z1+up-z0)*lift-up*low
    r=R0-.25*math.sin(math.pi*seg(t,.34,.80)); grip=seg(t,.19,.27)
    tur.rotation_euler.z=turn; dr,dz=r,z+T-SH+.0; D=math.hypot(dr,dz); a=math.atan2(dz,dr)+math.acos(max(-1,min(1,(L1*L1+D*D-L2*L2)/(2*L1*D)))); er,ez=L1*math.cos(a),L1*math.sin(a); b=math.atan2(dz-ez,dr-er)
    u=Vector((math.cos(turn),math.sin(turn),0))
    a1.location=(0,0,SH); a1.rotation_euler=(0,-a,turn); a2.location=u*er+Vector((0,0,SH+ez)); a2.rotation_euler=(0,-b,turn)
    tool.location=u*r+Vector((0,0,z+T)); tool.rotation_euler.z=turn+math.pi/2
    v=Vector((-math.sin(turn),math.cos(turn),0))
    for g,s in zip(fing,(-1,1)): g.location=tool.location+v*s*(.235+.11*(1-grip)); g.rotation_euler.z=turn+math.pi/2
    held=t>.27; part.location=u*(r if held else R0)+Vector((0,0,(z-.2) if held else Z[0])); part.rotation_euler.z=turn
film=Film('robot',[base,tur,a1,a2,tool,*fing,part,*pads],pose,lambda t:(-14+12*io(t),17),frames=126,hold=(20,20),action='move',exposure=-.2,fill=(.8,.78))
