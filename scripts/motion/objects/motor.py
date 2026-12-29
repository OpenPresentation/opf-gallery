import bpy, math, sys
from mathutils import Vector, Matrix
TAU=math.tau
args=sys.argv[1:]
mode=args[0]  # still t file | range a b | glb file
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
def lin(h): 
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return [((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in v]+[1]
def mat(name,col,metal,rough,bump=None,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(col); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.15
    if bump:
        tc=nt.nodes.new('ShaderNodeTexCoord'); w=nt.nodes.new('ShaderNodeTexWave'); w.bands_direction='X'; w.inputs['Scale'].default_value=bump; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.01
        nt.links.new(tc.outputs['Object'],w.inputs['Vector']); nt.links.new(w.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    return m
PAINT=mat('Paint','#0A7A62',.15,.38,coat=.4); ALU=mat('Aluminium','#969DA3',1,.36); STEEL=mat('Steel','#B4BABF',1,.2); LAM=mat('Laminations','#9BA2A8',1,.42,bump=9); DARK=mat('Magnets','#2B3136',.6,.36); COPPER=mat('Copper','#D9824A',1,.27); BLACK=mat('Black','#1d2226',0,.5)
def obj(name,verts,faces,m,smooth=True,bevel=0,parent=None):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.validate(); me.update(); o=bpy.data.objects.new(name,me); C.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=math.radians(35); b.harden_normals=True
    for p in me.polygons: p.use_smooth=smooth
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32)) if not bevel else None
    o.select_set(False)
    if parent: o.parent=parent
    return o
def rev(name,prof,m,n=96,bevel=.012,parent=None):
    """closed profile [(x,r)] turned around X"""
    v=[];f=[];k=len(prof)
    for i in range(n):
        a=TAU*i/n
        v+=[(x,r*math.cos(a),r*math.sin(a)) for x,r in prof]
    for i in range(n):
        for j in range(k): f.append((i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j))
    return obj(name,v,f,m,bevel=bevel,parent=parent)
def tube(name,x0,x1,r0,r1,m,**k): return rev(name,[(x0,r0),(x1,r0),(x1,r1),(x0,r1)],m,**k)
def rod(name,x0,x1,r,m,n=64,bevel=.015,parent=None,at=(0,0)):
    v=[];f=[]
    for x in(x0,x1): v+=[(x,at[0]+r*math.cos(TAU*i/n),at[1]+r*math.sin(TAU*i/n)) for i in range(n)]
    f=[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return obj(name,v,f,m,bevel=bevel,parent=parent)
def prism(name,outline,x0,x1,m,bevel=.012,parent=None):
    """outline = [(y,z)] pulled along X"""
    n=len(outline); v=[(x,y,z) for x in(x0,x1) for y,z in outline]
    return obj(name,v,[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,bevel=bevel,parent=parent)
def arc(r0,r1,a0,a1,n=8): return [(r1*math.cos(a0+(a1-a0)*i/n),r1*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]+[(r0*math.cos(a1-(a1-a0)*i/n),r0*math.sin(a1-(a1-a0)*i/n)) for i in range(n+1)]
def box(name,x0,x1,y0,y1,z0,z1,m,bevel=.03,parent=None): return prism(name,[(y0,z0),(y1,z0),(y1,z1),(y0,z1)],x0,x1,m,bevel,parent)
def group(name): o=bpy.data.objects.new(name,None); C.objects.link(o); return o
def ring(o,n,off=0):
    for i in range(1,n):
        d=bpy.data.objects.new(f'{o.name}.{i}',o.data); C.objects.link(d); d.parent=o.parent; d.matrix_basis=Matrix.Rotation(TAU*i/n,4,'X')@o.matrix_basis
        for m in o.modifiers:
            q=d.modifiers.new(m.name,m.type)
            for p in ('width','segments','limit_method','angle_limit','harden_normals'): setattr(q,p,getattr(m,p))
# ---- housing
H=group('Housing'); tube('shell',-.9,.9,.9,1.0,PAINT,parent=H,n=128)
fin=box('fin',-.78,.78,-.014,.014,.99,1.1,PAINT,bevel=.01,parent=H); ring(fin,44)
for x in(-.9,.8): tube('flange',x,x+.1,.9,1.12,PAINT,parent=H,n=128)
box('terminal box',-.45,.35,-.3,.3,1.02,1.42,PAINT,bevel=.05,parent=H); box('lid',-.48,.38,-.33,.33,1.42,1.5,ALU,bevel=.03,parent=H)
for y in(-1,1):
    for x in(-.6,.42): box('foot',x,x+.2,min(y*.55,y*1.12),max(y*.55,y*1.12),-1.22,-1.12,PAINT,bevel=.03,parent=H); prism('leg',[(y*.55,-1.14),(y*.95,-1.14),(y*.8,-.6),(y*.6,-.75)],x+.05,x+.15,PAINT,parent=H)
# ---- stator
T=group('Stator'); tube('yoke',-.62,.62,.76,.885,LAM,parent=T,n=128)
N=18
tooth=prism('tooth',arc(.6,.78,-.055,.055,3),-.62,.62,LAM,bevel=0,parent=T); shoe=prism('shoe',arc(.555,.6,-.15,.15,6),-.62,.62,LAM,bevel=.006,parent=T); ring(tooth,N); ring(shoe,N)
cu=bpy.data.curves.new('coil','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0125; cu.bevel_resolution=2
for lay in range(3):
    for k in range(8):
        r=.622+k*.0165; h=.05+.02*lay+.0*k; w=.052+lay*.021; L=.655+lay*.021; sp=cu.splines.new('POLY'); pts=[]
        for cx,cy,a0 in((L-.03,w-.03,0),(-L+.03,w-.03,.25),(-L+.03,-w+.03,.5),(L-.03,-w+.03,.75)):
            for j in range(5): a=(a0+j/16)*TAU; pts.append((cx+.03*math.cos(a),r,cy+.03*math.sin(a)))
        sp.points.add(len(pts)-1); sp.use_cyclic_u=True
        for p,q in zip(sp.points,pts): p.co=(*q,1)
co=bpy.data.objects.new('coil',cu); cu.materials.append(COPPER); C.objects.link(co); co.parent=T; ring(co,N)
# ---- rotor
R=group('Rotor'); rod('core',-.6,.6,.46,BLACK,n=128,parent=R)
mg=prism('magnet',arc(.455,.53,-.33,.33,12),-.58,.58,DARK,bevel=.015,parent=R); ring(mg,8)
for x in(-.68,.6): tube('end ring',x,x+.08,.16,.5,ALU,parent=R)
rod('shaft',-1.75,1.2,.15,STEEL,parent=R); rod('shoulder',-.86,.86,.2,STEEL,parent=R); box('key',-1.65,-1.25,-.03,.03,.1,.185,STEEL,bevel=.01,parent=R)
# ---- bearings
def bearing(name):
    g=group(name); tube('outer',-.09,.09,.31,.37,STEEL,parent=g); tube('inner',-.09,.09,.155,.215,STEEL,parent=g); tube('cage',-.03,.03,.245,.28,COPPER,parent=g,bevel=.005)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055,segments=24,ring_count=16,location=(0,.2625,0)); b=bpy.context.object; b.data.materials.append(STEEL); b.name='ball'; bpy.ops.object.shade_smooth(); b.parent=g; ring(b,11); return g
B1=bearing('Front bearing'); B2=bearing('Rear bearing')
# ---- caps
def cap(name,s):
    g=group(name); p=[(0,1.1),(0,.89),(-.1,.86),(-.1,.42),(.05,.4),(.05,.375),(-.13,.375),(-.13,.19),(-.2,.19),(-.2,.44),(-.17,.5),(-.17,.98),(-.13,1.1)]
    rev('plate',[(x*s,r) for x,r in p],ALU,parent=g,n=128)
    rb=box('rib',min(s*-.25,s*-.15),max(s*-.25,s*-.15),-.03,.03,.42,.96,ALU,bevel=.012,parent=g); ring(rb,6); return g
CF=cap('Front cap',1); CR=cap('Rear cap',-1)
def bolts(name,s):
    g=group(name)
    for i in range(6):
        a=TAU*(i+.5)/6; e=group(f'{name} {i}'); e.parent=g; e.location=(0,.955*math.cos(a),.955*math.sin(a))
        prism('head',[(.06*math.cos(TAU*j/6),.06*math.sin(TAU*j/6)) for j in range(6)],*sorted((s*-.1,0)),STEEL,bevel=.008,parent=e); rod('stem',*sorted((0,s*.3)),.028,STEEL,n=20,bevel=.004,parent=e); tube('washer',*sorted((0,s*.012)),.03,.08,STEEL,parent=e,n=32,bevel=.003)
    return g
BF=bolts('Front bolts',1); BR=bolts('Rear bolts',-1)
# home x, exploded x
P={BF:(-1.045,-5.5),CF:(-.91,-4.5),B1:(-.93,-3.5),R:(0,-1.35),T:(0,1.05),H:(0,3.1),B2:(.93,4.75),CR:(.91,5.75),BR:(1.045,6.75)}
def io(t): t=max(0,min(1,t)); return t*t*t*(t*(6*t-15)+10)
order={BF:0,BR:0,CF:.07,CR:.07,B1:.13,B2:.13,H:.18,R:.2,T:.2}
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); S.camera=cam; cam.data.lens=85
def pose(t):
    """t 0 = assembled, 1 = apart"""
    for o,(a,b) in P.items(): o.location.x=a+(b-a)*io((t-.1-order[o])/.6)
    spin=io((t-.02)/.95)
    R.rotation_euler.x=spin*TAU*.75
    for g,s in((BF,1),(BR,-1)):
        for e in g.children: e.rotation_euler.x=s*TAU*1.5*io((t-.08)/.45)
    e=io((t-.08)/.8); yaw=math.radians(-48+20*io(t)); pit=math.radians(17+3*e); d=15.6+14.2*e; tgt=Vector((-.1+.5*e,0,.1-.2*e))
    cam.location=tgt+d*Vector((math.sin(yaw)*math.cos(pit),-math.cos(yaw)*math.cos(pit),math.sin(pit))); cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
# ---- light
def area(loc,size,power,col='#ffffff',sy=None,at=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.size=size; l.color=lin(col)[:3]
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-2,-5,9),14,1500,sy=5); area((-13,-7,4),6,950,sy=8); area((11,-9,3),5,520,sy=7); area((3,9,5),16,1100,sy=3,col='#e6f4ff')
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; bg.inputs[1].default_value=.55
tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); cr=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'],sx.inputs[0]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; nt.links.new(sx.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0])
cr.color_ramp.elements[0].color=(.12,.13,.14,1); cr.color_ramp.elements[1].color=(1,1,1,1); e=cr.color_ramp.elements.new(.5); e.color=(.35,.37,.39,1)
bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-1.225)); fl=bpy.context.object; fl.is_shadow_catcher=True; fl.name='floor'
S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.samples=int(__import__('os').environ.get('SPP','40')); cy.use_adaptive_sampling=True; cy.adaptive_threshold=.04; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=6; cy.diffuse_bounces=2; cy.glossy_bounces=4; cy.sample_clamp_indirect=4; cy.seed=7; cy.denoising_quality=__import__('os').environ.get('DQ','HIGH'); cy.denoising_prefilter=__import__('os').environ.get('DP','ACCURATE')
S.render.use_persistent_data=True; S.render.film_transparent=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.12
S.render.resolution_x=1920; S.render.resolution_y=1080; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.compression=15
def shoot(t,f):
    import time; pose(t); S.render.filepath=f; a=time.time(); bpy.ops.render.render(write_still=True); print('SHOT',round(time.time()-a,1),flush=True)
if mode=='still':
    S.render.resolution_percentage=int(args[3]) if len(args)>3 else 100; shoot(float(args[1]),args[2])
elif mode=='range':
    import os
    n=int(args[1]); S.render.resolution_x=1600; S.render.resolution_y=900
    for i in range(int(args[2]),int(args[3])):
        f=f"{os.environ.get('MOTION_WORK','/tmp/opf-motion')}/motor/f/{i:04d}.png"
        if not os.path.exists(f): shoot(i/(n-1),f)
elif mode=='save':
    bpy.data.objects.remove(fl)
    for fr,t in((1,0),(136,1)):
        pass
    for i in range(0,136,3):
        pose(i/135)
        for o in list(P)+list(BF.children)+list(BR.children): o.keyframe_insert('location',frame=i+1); o.keyframe_insert('rotation_euler',frame=i+1)
    S.frame_end=136; S.render.fps=30
    bpy.ops.wm.save_as_mainfile(filepath=args[1]+'.blend'); bpy.ops.export_scene.gltf(filepath=args[1]+'.glb',export_apply=True,export_animations=True,export_animation_mode='SCENE')
elif mode=='rig':
    # one named mesh per part, each tied to its own bone, with the coming apart saved as "apart"
    # (PowerPoint plays bone animation only)
    bpy.data.objects.remove(fl); pose(0); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    parts=[(o.name,o,None) for o in P if o not in(BF,BR)]
    for g in(BF,BR):
        parts.append((g.name,g,None)); parts+=[(f'{g.name[:-1]} {i+1}',e,g.name) for i,e in enumerate(g.children)]
    built=[]
    for name,o,up in parts:
        if o in(BF,BR): built.append((name,o,up,None)); continue
        import bmesh
        bm=bmesh.new(); mats=[]
        for c in o.children_recursive:
            if c.type not in('MESH','CURVE'): continue
            ev=c.evaluated_get(dg); me=bpy.data.meshes.new_from_object(ev,depsgraph=dg); me.transform(c.matrix_world)
            for p in me.polygons: p.material_index=0
            m=c.data.materials[0]
            if m not in mats: mats.append(m)
            for p in me.polygons: p.material_index=mats.index(m)
            bm.from_mesh(me)
        me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(m)
        built.append((name,o,up,me))
    arm=bpy.data.armatures.new('Electric motor'); ao=bpy.data.objects.new('Electric motor',arm); C.objects.link(ao); bpy.context.view_layer.objects.active=ao; ao.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    base=arm.edit_bones.new('Base'); base.head=(0,0,0); base.tail=(0,.3,0)
    homes={}
    for name,o,up,me in built:
        b=arm.edit_bones.new(name+' bone'); h=o.matrix_world.translation.copy(); homes[name]=h; b.head=h; b.tail=h+Vector((0,.3,0)); b.parent=arm.edit_bones[up+' bone'] if up else base
    bpy.ops.object.mode_set(mode='OBJECT')
    for name,o,up,me in built:
        if not me: continue
        n=bpy.data.objects.new(name+' part',me); C.objects.link(n); n.parent=ao; vg=n.vertex_groups.new(name=name+' bone'); vg.add(range(len(me.vertices)),1,'REPLACE'); md=n.modifiers.new('rig','ARMATURE'); md.object=ao
    for b in ao.pose.bones: b.rotation_mode='XYZ'
    act=bpy.data.actions.new('apart'); ao.animation_data_create().action=act
    for i in range(0,136,5):
        pose(i/135)
        for name,o,up,me in built:
            b=ao.pose.bones[name+' bone']; b.location=(0,0,0) if up else (o.location.x-P[o][0],0,0); b.rotation_euler=o.rotation_euler
            if not up: b.keyframe_insert('location',frame=i+1)
            if up or o is R: b.keyframe_insert('rotation_euler',frame=i+1)
    pose(0); keep={ao,*ao.children}
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
    S.frame_start=1; S.frame_end=136; S.render.fps=30; S.frame_set(1)
    bpy.ops.export_scene.gltf(filepath=args[1],export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_yup=True,export_texcoords=False)
