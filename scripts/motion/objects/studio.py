"""The 3D studio of OPF Motion Graphics: materials, building blocks, light, a camera that frames itself, and the exports.
   python make.py <object> still <t> <file> [percent] | sheet <file> | film | rig <file>"""
import bpy, math, os, sys, time, bmesh
import numpy as np
from mathutils import Vector, Matrix
TAU=math.tau; WORK=os.environ.get('MOTION_WORK','/tmp/opf-motion')
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return [((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in v]+[1]
def mat(name,col,metal=0,rough=.4,coat=0,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; i=b.inputs
    i['Base Color'].default_value=lin(col); i['Metallic'].default_value=metal; i['Roughness'].default_value=rough; i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.12
    if emit: i['Emission Color'].default_value=lin(col); i['Emission Strength'].default_value=emit
    return m
PAINT=mat('Paint','#0A7A62',.1,.5,.06); PALE=mat('Pale paint','#7DB9AA',.05,.5,.06); ALU=mat('Aluminium','#969DA3',1,.36); STEEL=mat('Steel','#B4BABF',1,.2); DARK=mat('Graphite','#2B3136',.5,.4); BLACK=mat('Black','#15191C',0,.45); COPPER=mat('Copper','#D9824A',1,.27); WHITE=mat('White','#E9EBEA',0,.42,.25); GLASS=mat('Dark glass','#0E1A20',0,.07,1); GOLD=mat('Gold','#D8B25C',1,.25); BLUE=mat('Cell blue','#123A5C',.1,.42); RUBBER=mat('Rubber','#1B1E20',0,.75); CARD=mat('Cardboard','#C08F5E',0,.8)
def sheer(name,col,alpha):
    m=mat(name,col,0,.35); i=m.node_tree.nodes['Principled BSDF'].inputs; i['Alpha'].default_value=alpha; i['Specular IOR Level'].default_value=.08; return m
CLEAR=sheer('Clear glass','#9FD3C7',.13)

def group(name,parent=None,at=(0,0,0)):
    o=bpy.data.objects.new(name,None); C.objects.link(o); o.parent=parent; o.location=at; return o
def obj(name,verts,faces,m,bevel=0,parent=None,at=(0,0,0),segments=3):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.validate()
    b=bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free()
    o=bpy.data.objects.new(name,me); C.objects.link(o); me.materials.append(m); o.parent=parent; o.location=at
    if bevel:
        q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=segments; q.limit_method='ANGLE'; q.angle_limit=math.radians(35); q.harden_normals=True
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    else:
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(32))
    return o
def loft(name,outlines,m,**k):
    """rings of points joined into one closed skin"""
    n=len(outlines[0]); v=[p for r in outlines for p in r]; q=len(outlines)
    f=[tuple(range(n)),tuple(range((q-1)*n,q*n))]+[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(q-1) for i in range(n)]
    return obj(name,v,f,m,**k)
AX={'x':lambda a,b,c:(c,a,b),'y':lambda a,b,c:(a,c,b),'z':lambda a,b,c:(a,b,c)}
def prism(name,outline,lo,hi,m,axis='z',**k):
    p=AX[axis]; return loft(name,[[p(a,b,c) for a,b in outline] for c in(lo,hi)],m,**k)
def box(name,size,m,at=(0,0,0),bevel=.03,**k):
    """at = the middle of the box"""
    x,y,z=[s/2 for s in size]; return prism(name,[(-x,-y),(x,-y),(x,y),(-x,y)],-z,z,m,bevel=min(bevel,min(size)*.45),at=at,**k)
def rounded(w,h,r,n=8,cx=0,cy=0): return [(cx+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)) for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for a in[(q+i/n)*TAU/4 for i in range(n+1)]]
def slab(name,w,h,r,lo,hi,m,axis='z',**k): return prism(name,rounded(w,h,r),lo,hi,m,axis,**k)
def rod(name,lo,hi,r,m,axis='z',n=64,bevel=.015,**k): return prism(name,[(r*math.cos(TAU*i/n),r*math.sin(TAU*i/n)) for i in range(n)],lo,hi,m,axis,bevel=min(bevel,r*.4,(hi-lo)*.4),**k)
def rev(name,prof,m,axis='z',n=96,bevel=0,**k):
    """closed profile [(height, radius)] turned around the axis"""
    p=AX[axis]; q=len(prof); v=[p(r*math.cos(TAU*i/n),r*math.sin(TAU*i/n),h) for i in range(n) for h,r in prof]
    return obj(name,v,[(i*q+j,i*q+(j+1)%q,((i+1)%n)*q+(j+1)%q,((i+1)%n)*q+j) for i in range(n) for j in range(q)],m,bevel=bevel,**k)
def tube(name,lo,hi,r0,r1,m,axis='z',bevel=.012,**k): return rev(name,[(lo,r0),(hi,r0),(hi,r1),(lo,r1)],m,axis,bevel=min(bevel,(r1-r0)*.4,(hi-lo)*.4),**k)
def frame(name,outer,inner,lo,hi,m,axis='z',**k):
    """a plate with a hole: two outlines with the same number of points"""
    p=AX[axis]; n=len(outer); v=[p(a,b,c) for c in(lo,hi) for o in(outer,inner) for a,b in o]; f=[]
    for i in range(n):
        j=(i+1)%n; f+=[(i,j,n+j,n+i),(2*n+i,2*n+j,3*n+j,3*n+i),(i,j,2*n+j,2*n+i),(n+i,n+j,3*n+j,3*n+i)]
    return obj(name,v,f,m,**k)
def ball(name,r,m,at=(0,0,0),parent=None,seg=48): 
    v=[];n=seg//2
    prof=[(-r*math.cos(math.pi*i/n),max(1e-4,r*math.sin(math.pi*i/n))) for i in range(n+1)]
    q=len(prof); vs=[(R*math.cos(TAU*i/seg),R*math.sin(TAU*i/seg),h) for i in range(seg) for h,R in prof]
    return obj(name,vs,[(i*q+j,i*q+j+1,((i+1)%seg)*q+j+1,((i+1)%seg)*q+j) for i in range(seg) for j in range(q-1)],m,at=at,parent=parent)
def copy(o,at=None,turn=None,parent=None,name=None):
    d=bpy.data.objects.new(name or o.name+'.1',o.data); C.objects.link(d); d.parent=parent or o.parent; d.matrix_basis=o.matrix_basis.copy()
    if at is not None: d.location=at
    if turn: d.matrix_basis=Matrix.Rotation(turn[1],4,turn[0].upper())@d.matrix_basis
    for m in o.modifiers:
        q=d.modifiers.new(m.name,m.type)
        for p in('width','segments','limit_method','angle_limit','harden_normals'): setattr(q,p,getattr(m,p))
    return d
def cable(name,pts,r,m,parent=None,cyclic=False):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4; cu.use_fill_caps=True; s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyclic
    for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    cu.materials.append(m); o=bpy.data.objects.new(name,cu); C.objects.link(o); o.parent=parent; return o
def io(t): t=max(0,min(1,t)); return t*t*t*(t*(6*t-15)+10)
def seg(t,a,b): return io((t-a)/(b-a))

class Film:
    """One object. parts: {group: ...} the pieces that move, pose(t): t 0 to 1, camera(t): (yaw, pitch) in degrees."""
    def __init__(f,name,parts,pose,camera,frames=106,back=True,hold=(20,45),action='apart',fill=(.80,.74),lens=85,floor=None,exposure=.12,ease=None):
        f.name,f.parts,f.pose,f.camera,f.frames,f.back,f.hold,f.action,f.fill,f.floor=name,parts,pose,camera,frames,back,hold,action,fill,floor; f.exposure=exposure
        f.dir=f'{WORK}/{name}'; os.makedirs(f.dir+'/f',exist_ok=True)
        cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); S.camera=cam; cam.data.lens=lens; f.cam=cam; f.tx=18/lens; f.track=None
    def t(f,i): return i/(f.frames-1) if f.back else i/f.frames
    def points(f):
        bpy.context.view_layer.update(); return np.array([tuple(o.matrix_world@Vector(c)) for o in C.objects if o.type in('MESH','CURVE') and o.name!='floor' for c in o.bound_box])
    def aim(f):
        """The camera for every frame: the object always fits, and the path is smoothed. Checked for every frame."""
        out=[];pts=[];R=[]
        for i in range(f.frames):
            t=f.t(i); f.pose(t); p=f.points(); y,q=[math.radians(a) for a in f.camera(t)]
            b=np.array([math.sin(y)*math.cos(q),-math.cos(y)*math.cos(q),math.sin(q)]); r=np.array([math.cos(y),math.sin(y),0]); u=np.cross(b,r)
            c=np.array([p@r,p@u,p@b]); tgt=c.mean(1); d=20.
            for _ in range(40):
                z=(d-(c[2]-tgt[2])); X=(c[0]-tgt[0])/z/f.tx; Y=(c[1]-tgt[1])/z/f.tx/.5625
                tgt[0]+=(X.max()+X.min())/2*d*f.tx; tgt[1]+=(Y.max()+Y.min())/2*d*f.tx*.5625
                d*=max((X.max()-X.min())/2/f.fill[0],(Y.max()-Y.min())/2/f.fill[1])**.8
            out.append([*(r*tgt[0]+u*tgt[1]+b*tgt[2]),math.log(d)]); pts.append(c); R.append((r,u,b))
        a=np.array(out); n=len(a); k=np.exp(-.5*(np.arange(-21,22)/7.)**2); k/=k.sum()
        pad=np.concatenate([a[1:22][::-1],a,a[-22:-1][::-1]]) if f.back else np.concatenate([a[-21:],a,a[:21]])
        a=np.stack([np.convolve(pad[:,j],k,'valid') for j in range(4)],1); worst=0
        for (r,u,b),c,q in zip(R,pts,a):
            g=[q[:3]@r,q[:3]@u,q[:3]@b]; z=math.exp(q[3])-(c[2]-g[2]); worst=max(worst,abs((c[0]-g[0])/z/f.tx).max(),abs((c[1]-g[1])/z/f.tx/.5625).max())
        if worst>.93: a[:,3]+=math.log(worst/.93)
        print('EDGE',round(min(worst,.93),3)); f.track=(a,R)
    def place(f,t):
        a,R=f.track; x=t*(f.frames-1) if f.back else t*f.frames; i=min(int(round(x)),f.frames-1); r,u,b=[Vector(v) for v in R[i]]; q=a[i]
        f.cam.location=Vector(q[:3])+b*math.exp(q[3]); m=Matrix((r,u,b)).transposed(); f.cam.rotation_euler=m.to_euler()
    def studio(f):
        f.pose(0); p=f.points(); size=max(p.max(0)-p.min(0)); k=size/3.4; zero=f.floor if f.floor is not None else p[:,2].min()-.004*size
        def area(loc,s,power,col='#ffffff',sy=None):
            l=bpy.data.lights.new('a','AREA'); l.energy=power*k*k; l.size=s*k; l.color=lin(col)[:3]
            if sy: l.shape='RECTANGLE'; l.size_y=sy*k
            o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=Vector(loc)*k; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
        area((-2,-5,9),14,1500,sy=5); area((-13,-7,4),6,950,sy=8); area((11,-9,3),5,520,sy=7); area((3,9,5),16,1100,sy=3,col='#e6f4ff')
        w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; bg.inputs[1].default_value=.55
        tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); cr=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1
        L=nt.links.new; L(tc.outputs['Generated'],sx.inputs[0]); L(sx.outputs[2],mr.inputs[0]); L(mr.outputs[0],cr.inputs[0]); L(cr.outputs[0],bg.inputs[0])
        e=cr.color_ramp.elements; e[0].color=(.12,.13,.14,1); e[1].color=(1,1,1,1); e.new(.5).color=(.35,.37,.39,1)
        me=bpy.data.meshes.new('floor'); h=60*k; me.from_pydata([(-h,-h,0),(h,-h,0),(h,h,0),(-h,h,0)],[],[(0,1,2,3)]); fl=bpy.data.objects.new('floor',me); C.objects.link(fl); fl.location.z=zero; fl.is_shadow_catcher=True
        S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=int(os.environ.get('SPP','12')); c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=2; c.glossy_bounces=4; c.transparent_max_bounces=12; c.sample_clamp_indirect=4; c.seed=7; c.denoising_quality=os.environ.get('DQ','HIGH'); c.denoising_prefilter=os.environ.get('DP','ACCURATE')
        r=S.render; r.use_persistent_data=True; r.film_transparent=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=f.exposure
        r.resolution_x=1600; r.resolution_y=900; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.image_settings.compression=15
    def shoot(f,t,file):
        f.pose(t); f.place(t); S.render.filepath=file; a=time.time(); bpy.ops.render.render(write_still=True); print('SHOT',round(time.time()-a,1),flush=True)
    def run(f,args):
        mode=args[0]
        if mode=='rig': return f.rig(args[1])
        f.aim(); f.studio()
        if mode=='still': S.render.resolution_percentage=int(args[3]) if len(args)>3 else 100; f.shoot(float(args[1]),args[2])
        if mode=='sheet':
            S.render.resolution_percentage=int(args[2]) if len(args)>2 else 45
            for j,t in enumerate((0,.35,.55,1) if f.back else (0,.25,.5,.75)): f.shoot(t,f'{args[1]}{j}.png')
        if mode=='film':
            for i in range(f.frames):
                p=f'{f.dir}/f/{i:04d}.png'
                if not os.path.exists(p): f.shoot(f.t(i),p)
    def rig(f,file):
        """One named mesh for each part, each tied to its own bone (PowerPoint plays bone animation only)."""
        f.pose(0); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); own=set(f.parts); built=[]
        def kids(o):
            for c in o.children:
                if c in own: continue
                yield c; yield from kids(c)
        for o in f.parts:
            bm=bmesh.new(); mats=[]
            for c in ([o] if o.type!='EMPTY' else [])+list(kids(o)):
                if c.type not in('MESH','CURVE'): continue
                me=bpy.data.meshes.new_from_object(c.evaluated_get(dg),depsgraph=dg); me.transform(c.matrix_world); m=c.data.materials[0]
                if m not in mats: mats.append(m)
                me.polygons.foreach_set('material_index',[mats.index(m)]*len(me.polygons)); bm.from_mesh(me)
            me=bpy.data.meshes.new(o.name); bm.to_mesh(me); bm.free()
            for m in mats: me.materials.append(m)
            built.append((o,me,o.matrix_world.copy()))
        arm=bpy.data.armatures.new(f.name); ao=bpy.data.objects.new(f.name,arm); C.objects.link(ao); bpy.context.view_layer.objects.active=ao; ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
        base=arm.edit_bones.new('Base'); base.head=(0,0,0); base.tail=(0,.3,0)
        for o,me,h in built: b=arm.edit_bones.new(o.name+' bone'); b.head=h.translation; b.tail=h.translation+Vector((0,.3,0)); b.parent=base
        bpy.ops.object.mode_set(mode='OBJECT'); names=[(o,o.name,h) for o,_,h in built]
        for o,me,h in built:
            if not len(me.vertices): continue
            n=bpy.data.objects.new(o.name+' part',me); C.objects.link(n); n.parent=ao; n.vertex_groups.new(name=o.name+' bone').add(range(len(me.vertices)),1,'REPLACE'); n.modifiers.new('rig','ARMATURE').object=ao
        ao.animation_data_create().action=bpy.data.actions.new(f.action); last=None
        for i in range(0,f.frames+(0 if f.back else 1),3 if f.back else 1):
            f.pose(i/(f.frames-1) if f.back else i/f.frames); bpy.context.view_layer.update()
            for o,name,h in names:
                D=o.matrix_world@h.inverted(); T=Matrix.Translation(h.translation); b=ao.pose.bones[name+' bone']; B=T.inverted()@D@T; loc,q,_=B.decompose()
                if b.get('q'): 
                    if Vector(b['q']).dot(Vector(q))<0: q.negate()
                b['q']=list(q); b.rotation_mode='QUATERNION'; b.location=loc; b.rotation_quaternion=q; b.keyframe_insert('location',frame=i+1); b.keyframe_insert('rotation_quaternion',frame=i+1)
        for b in ao.pose.bones:
            if 'q' in b: del b['q']
        keep={ao,*ao.children}
        for o in list(bpy.data.objects):
            if o not in keep: bpy.data.objects.remove(o)
        S.frame_start=1; S.frame_end=f.frames; S.render.fps=30; S.frame_set(1)
        bpy.ops.export_scene.gltf(filepath=file,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_texcoords=False)
