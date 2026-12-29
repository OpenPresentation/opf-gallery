from studio import *
Hh=2.75
tower=group('Tower'); rev('mast',[(0,.001),(0,.21),(Hh-.42,.13),(Hh-.42,.001)],WHITE,parent=tower,n=96); rod('foot',0,.05,.42,DARK,parent=tower); rod('yaw ring',Hh-.44,Hh-.36,.2,STEEL,parent=tower)
def shell(name,top,g):
    n=20; sec=[]
    for x,w,h in((-.62,.30,.30),(-.5,.36,.36),(.2,.4,.38),(1.0,.38,.36),(1.28,.30,.29)):
        a=[(i/n)*math.pi for i in range(n+1)]; q=.55
        o=[(math.copysign(abs(math.cos(b))**q,math.cos(b))*w,math.sin(b)**q*h*(1 if top else -1)) for b in a]; e=[(y*.93,z*.93) for y,z in o[::-1]]
        sec.append([(x,y,z) for y,z in o+e])
    m=len(sec[0]); v=[p for r in sec for p in r]; f=[(j*m+i,j*m+(i+1)%m,(j+1)*m+(i+1)%m,(j+1)*m+i) for j in range(len(sec)-1) for i in range(m)]
    half=n+1
    for j in(0,len(sec)-1): f+=[(j*m+i,j*m+i+1,j*m+m-2-i,j*m+m-1-i) for i in range(half-1)]
    return obj(name,v,f,PAINT,parent=g)
nac=group('Nacelle',at=(0,0,Hh)); shell('lower shell',False,nac); box('floor',(1.6,.6,.03),DARK,at=(.32,0,-.27),parent=nac,bevel=.008)
lid=group('Nacelle lid',at=(0,0,Hh+.62)); shell('upper shell',True,lid); rod('sensor',.3,.62,.012,STEEL,parent=lid,at=(1.05,0,0),n=12); ball('cup',.035,DARK,at=(1.05,0,.63),parent=lid,seg=20)
drive=group('Drivetrain',at=(0,0,Hh)); 
tube('main bearing',-.42,-.28,.105,.2,STEEL,'x',parent=drive); box('bearing foot',(.14,.42,.14),ALU,at=(-.35,0,-.2),parent=drive,bevel=.02)
rod('gearbox',.02,.34,.25,ALU,'x',parent=drive,bevel=.02); rod('gearbox end',.34,.46,.17,ALU,'x',parent=drive)
for i in range(10): rod('gear bolt',.0,.03,.018,STEEL,'x',parent=drive,at=(0,.215*math.cos(TAU*i/10),.215*math.sin(TAU*i/10)),n=6,bevel=.003)
box('generator',(.42,.44,.4),DARK,at=(.98,0,-.03),parent=drive,bevel=.05)
for i in range(7): box('fin',(.018,.46,.42),ALU,at=(.82+i*.054,0,-.03),parent=drive,bevel=.004)
rotor=group('Rotor',at=(0,0,Hh)); rod('main shaft',-.75,.02,.095,STEEL,'x',parent=rotor); rod('shaft collar',-.2,-.12,.13,COPPER,'x',parent=rotor)
rev('hub',[(-.72,.001),(-.72,.2),(-.78,.25),(-1.0,.25),(-1.14,.2),(-1.23,.11),(-1.26,.001)],WHITE,'x',parent=rotor)
def blade():
    secs=[];n=36;L=2.05
    for k in range(25):
        u=k/24; z=.16+L*u; c=.12 if u<.04 else .12+(.36-.12)*io((u-.04)/.18) if u<.22 else .36*(1-(u-.22)/.78)**.8*.86+.05; th=.12*(1-io(u/.25))+c*.17*io(u/.25)+.003; tw=math.radians(24*(1-u)**1.6+4); r=[]
        for i in range(n):
            a=TAU*i/n; X=math.cos(a); Y=math.sin(a)*(1 if u<.04 else (.62+.38*(1-X)*.9)); p=(X*c/2-(c/2-.06)*io(u/.2)*-.55,Y*th/2)
            y,x=p[0]*math.cos(tw)-p[1]*math.sin(tw),p[0]*math.sin(tw)+p[1]*math.cos(tw); r.append((x-.9-.05*u*u,y,z))
        secs.append(r)
    return secs
b=loft('blade',blade(),WHITE,parent=rotor); tip=box('dummy',(.001,.001,.001),WHITE,at=(-.9,0,0),parent=rotor,bevel=0)
for i in(1,2): copy(b,turn=('x',TAU*i/3))
for i in range(3): r=rod('blade root',.2,.27,.085,DARK,parent=rotor); r.matrix_basis=Matrix.Rotation(TAU*i/3,4,'X')@Matrix.Translation((-.9,0,0))
fast=group('Fast shaft',at=(0,0,Hh)); rod('fast shaft',.46,.8,.035,STEEL,'x',parent=fast); rod('brake disc',.54,.56,.16,STEEL,'x',parent=fast)
for i in range(4): rod('disc hole',.533,.567,.03,COPPER,'x',parent=fast,at=(0,.1*math.cos(TAU*i/4),.1*math.sin(TAU*i/4)),n=24,bevel=.003)
def pose(t): rotor.rotation_euler.x=TAU*t/3; fast.rotation_euler.x=TAU*t
class F(Film):
    def aim(f):
        # the blades sweep a full circle: frame that circle, so the camera stands still
        Film.aim(f); a,R=f.track; a[:]=a.mean(0); a[:,3]+=.03
film=F('turbine',[tower,nac,lid,drive,rotor,fast],pose,lambda t:(-47,13),frames=120,back=False,action='turn',exposure=-.55,fill=(.8,.84))
