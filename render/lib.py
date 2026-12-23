"""Small modelling and material kit. Everything in the images is generated here: no photos, no downloaded models."""
import bpy, bmesh, math, random
from mathutils import Vector, noise
R=random.Random(4)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True
    return s

# ---------- materials ----------
def hexc(h,a=1):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(((c/12.92) if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v)+(a,)

class Mat:
    def __init__(s,name,color='#ffffff',rough=.6,**k):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.n=s.t.nodes
        s.b=next(x for x in s.n if x.type=='BSDF_PRINCIPLED'); s.out=next(x for x in s.n if x.type=='OUTPUT_MATERIAL')
        s.set('Base Color',hexc(color)); s.set('Roughness',rough)
        for a,v in k.items(): s.set(a.replace('_',' ').title().replace('Ior','IOR'),v)
    def set(s,i,v): s.b.inputs[i].default_value=v; return s
    def node(s,t,**k):
        x=s.n.new('ShaderNode'+t)
        for a,v in k.items():
            if a in x.inputs: x.inputs[a].default_value=v
            else: setattr(x,a,v)
        return x
    def link(s,a,b): s.t.links.new(a,b)
    def coord(s,scale=(1,1,1),kind='Object',rot=(0,0,0)):
        c=s.node('TexCoord'); m=s.node('Mapping'); m.inputs['Scale'].default_value=scale; m.inputs['Rotation'].default_value=rot
        s.link(c.outputs[kind],m.inputs['Vector']); return m.outputs[0]
    def noise(s,vec,scale,detail=6,rough=.55,dist=0):
        x=s.node('TexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        s.link(vec,x.inputs['Vector']); return x.outputs[0]
    def ramp(s,f,stops):
        x=s.node('ValToRGB'); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=hexc(c) if isinstance(c,str) else (c,c,c,1)
        s.link(f,x.inputs[0]); return x.outputs[0]
    def bump(s,h,strength=.2,dist=.01):
        x=s.node('Bump'); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        s.link(h,x.inputs['Height'])
        i=s.b.inputs['Normal']
        if i.is_linked: s.link(i.links[0].from_socket,x.inputs['Normal'])
        s.link(x.outputs[0],i); return s
    def mix(s,a,b,f,mode='MULTIPLY'):
        x=s.node('Mix'); x.data_type='RGBA'; x.blend_type=mode
        ins=[i for i in x.inputs if i.type=='RGBA']; fi=x.inputs[0]
        if hasattr(f,'links'): s.link(f,fi)
        else: fi.default_value=f
        for q,i in ((a,ins[0]),(b,ins[1])):
            if hasattr(q,'links'): s.link(q,i)
            else: i.default_value=hexc(q)
        return [o for o in x.outputs if o.type=='RGBA'][0]

def plaster(c='#e9e5dc'):
    m=Mat('plaster',c,.9); v=m.coord(); a=m.noise(v,1.6,8,.6,.6); m.link(m.mix(c,m.ramp(a,[(.3,.86),(.7,1.)]),1),m.b.inputs['Base Color'])
    m.bump(a,.25,.02); m.bump(m.noise(v,55,5,.7),.12,.004); return m.m
def wood(c1,c2,scale=1,axis='x',rough=.42,planks=None,bump=.12):
    m=Mat('wood',c1,rough); st={'x':(.6,9,9),'y':(9,.6,9),'z':(9,9,.6)}[axis]; v=m.coord(tuple(q*scale for q in st))
    if planks:
        L,W=planks; b=m.node('TexBrick'); b.offset=.37; b.inputs['Scale'].default_value=1; b.inputs['Mortar Size'].default_value=.0016; b.inputs['Mortar Smooth'].default_value=.3; b.inputs['Brick Width'].default_value=L; b.inputs['Row Height'].default_value=W
        b.inputs['Color1'].default_value=(0,0,0,1); b.inputs['Color2'].default_value=(1,1,1,1); b.inputs['Mortar'].default_value=(.5,.5,.5,1)
        m.link(m.coord((1,1,1),rot=(0,0,math.pi/2 if axis=='y' else 0)),b.inputs['Vector'])
        add=m.node('VectorMath',operation='MULTIPLY_ADD'); m.link(b.outputs['Color'],add.inputs[0]); add.inputs[1].default_value=(31,17,23); m.link(v,add.inputs[2]); v=add.outputs[0]
    g=m.noise(v,2.2,9,.62,1.4); f=m.noise(v,14,4,.7,.3)
    col=m.ramp(g,[(.25,c2),(.55,c1),(.8,c2)]); col=m.mix(col,m.ramp(f,[(.3,.78),(.65,1.)]),.7)
    if planks:
        col=m.mix(col,m.ramp(b.outputs['Color'],[(0,.72),(1,1.)]),.8); col=m.mix(col,m.ramp(b.outputs['Fac'],[(0,1.),(1,.18)]),1)
        inv=m.ramp(b.outputs['Fac'],[(0,1.),(1,0.)]); m.bump(inv,.5,.002)
    m.link(col,m.b.inputs['Base Color']); m.link(m.ramp(f,[(.2,rough+.12),(.8,rough-.08)]),m.b.inputs['Roughness']); m.bump(f,bump,.002); return m.m
def fabric(c,rough=.92,weave=900,sheen=.25,strength=.25,var=.9):
    m=Mat('fabric',c,rough); m.set('Sheen Weight',sheen); m.set('Sheen Roughness',.4); v=m.coord()
    w1=m.node('TexWave',bands_direction='X'); w2=m.node('TexWave',bands_direction='Y')
    for w in (w1,w2): w.inputs['Scale'].default_value=weave/6.28; w.inputs['Distortion'].default_value=1.2; w.inputs['Detail'].default_value=2; m.link(v,w.inputs['Vector'])
    m.link(m.mix(c,m.ramp(m.noise(v,9,6,.7),[(.3,var),(.7,1.)]),1),m.b.inputs['Base Color'])
    m.bump(w1.outputs['Fac'],strength,.0008); m.bump(w2.outputs['Fac'],strength,.0008); return m.m
def boucle(c):
    m=Mat('boucle',c,.95); m.set('Sheen Weight',.4); v=m.coord(); x=m.node('TexVoronoi'); x.inputs['Scale'].default_value=130; m.link(v,x.inputs['Vector'])
    m.link(m.mix(c,m.ramp(x.outputs[0],[(0,1.),(.7,.62)]),1),m.b.inputs['Base Color']); m.bump(x.outputs[0],-.9,.006); m.bump(m.noise(v,30,4),.4,.01); return m.m
def marble(base='#eceae6',vein='#7d7a74',scale=1.3,rough=.16,amount=.5):
    m=Mat('marble',base,rough); v=m.coord(); d=m.noise(v,scale*1.2,6,.6); a=m.node('VectorMath',operation='MULTIPLY_ADD'); m.link(d,a.inputs[0]); a.inputs[1].default_value=(1.5,1.1,.9); m.link(v,a.inputs[2])
    w=m.noise(a.outputs[0],scale,8,.55,.8); ve=m.ramp(w,[(.485,0.),(.499,1.),(.501,1.),(.523,0.)]); s=m.node('Math',operation='MULTIPLY'); m.link(ve,s.inputs[0]); s.inputs[1].default_value=amount
    col=m.mix(m.mix(base,m.ramp(d,[(.3,.88),(.7,1.)]),1),vein,s.outputs[0],'MIX'); m.link(col,m.b.inputs['Base Color']); return m.m
def travertine(c='#cfc3ae',tile=None):
    m=Mat('trav',c,.5); v=m.coord((1,5,5)); a=m.noise(v,1.3,9,.65,.7); col=m.mix(c,m.ramp(a,[(.3,.72),(.5,.95),(.75,1.)]),1); p=m.ramp(m.noise(m.coord((9,40,40)),2,5,.7),[(.24,0.),(.31,1.)]); col=m.mix(col,p,.35)
    if tile:
        b=m.node('TexBrick'); b.offset=.5; b.inputs['Scale'].default_value=1; b.inputs['Mortar Size'].default_value=.002; b.inputs['Brick Width'].default_value=tile[0]; b.inputs['Row Height'].default_value=tile[1]; b.inputs['Color1'].default_value=(.8,.8,.8,1); b.inputs['Color2'].default_value=(1,1,1,1); b.inputs['Mortar'].default_value=(.25,.25,.25,1); m.link(m.coord(),b.inputs['Vector']); col=m.mix(col,b.outputs['Color'],.8); m.bump(m.ramp(b.outputs['Fac'],[(0,1.),(1,0.)]),.4,.002)
    m.link(col,m.b.inputs['Base Color']); m.bump(p,.3,.002); return m.m
def metal(c='#b08d57',rough=.24):
    m=Mat('metal',c,rough,metallic=1.); m.link(m.ramp(m.noise(m.coord(),40,5,.7),[(.3,rough-.05),(.7,rough+.08)]),m.b.inputs['Roughness']); return m.m
def glass(c='#ffffff',rough=0.):
    m=Mat('glass',c,rough,ior=1.45); m.set('Transmission Weight',1.); return m.m
def pane():
    m=Mat('pane'); t=m.node('BsdfTransparent'); g=m.node('BsdfGlossy'); g.inputs['Roughness'].default_value=.0; f=m.node('Fresnel'); f.inputs[0].default_value=1.3; x=m.node('MixShader'); m.link(f.outputs[0],x.inputs[0]); m.link(t.outputs[0],x.inputs[1]); m.link(g.outputs[0],x.inputs[2]); m.link(x.outputs[0],m.out.inputs[0]); return m.m
def sheer(c='#f7f5f0',dens=.55):
    m=Mat('sheer',c); d=m.node('BsdfDiffuse'); d.inputs[0].default_value=hexc(c); tl=m.node('BsdfTranslucent'); tl.inputs[0].default_value=hexc(c); a=m.node('MixShader'); a.inputs[0].default_value=.6; m.link(d.outputs[0],a.inputs[1]); m.link(tl.outputs[0],a.inputs[2]); t=m.node('BsdfTransparent'); x=m.node('MixShader'); x.inputs[0].default_value=dens; m.link(t.outputs[0],x.inputs[1]); m.link(a.outputs[0],x.inputs[2]); m.link(x.outputs[0],m.out.inputs[0]); return m.m
def glow(c='#ffd2a0',s=20):
    m=Mat('glow'); e=m.node('Emission'); e.inputs[0].default_value=hexc(c); e.inputs[1].default_value=s; m.link(e.outputs[0],m.out.inputs[0]); return m.m
def leafmat(c='#2f4a25',c2='#54702f'):
    m=Mat('leaf',c,.38); m.set('Coat Weight',.15); o=m.node('ObjectInfo'); m.link(m.ramp(m.noise(m.coord(),7,3),[(.3,c),(.7,c2)]),m.b.inputs['Base Color']); tl=m.node('BsdfTranslucent'); tl.inputs[0].default_value=hexc('#7d9a3a'); x=m.node('MixShader'); x.inputs[0].default_value=.22; m.link(m.b.outputs[0],x.inputs[1]); m.link(tl.outputs[0],x.inputs[2]); m.link(x.outputs[0],m.out.inputs[0]); return m.m
def water(c='#cfeeee',bump=.12,scale=1.2,rough=0.,deep=None):
    m=Mat('water',c,rough,ior=1.33)
    if deep: m.set('Base Color',hexc(deep)); m.set('Roughness',.06)
    else: m.set('Transmission Weight',1.)
    v=m.coord((1,1.7,1)); m.bump(m.noise(v,scale,6,.55,.6),bump,.25); m.bump(m.noise(v,scale*5,4,.5),bump*.5,.05); return m.m

# ---------- geometry ----------
def link(o,mat=None,smooth=False):
    bpy.context.scene.collection.objects.link(o)
    if mat: o.data.materials.append(mat)
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    return o
def mesh(name,v,f,mat=None,smooth=False):
    d=bpy.data.meshes.new(name); d.from_pydata(v,[],f); d.update(); return link(bpy.data.objects.new(name,d),mat,smooth)
def mod(o,t,**k):
    m=o.modifiers.new(t,t)
    for a,v in k.items(): setattr(m,a,v)
    return m
def box(x,y,z,w,d,h,mat,bev=.004,seg=3,rot=0):
    """centre x,y; z is the bottom"""
    v=[(sx*w/2,sy*d/2,q*h) for q in (0,1) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
    o=mesh('box',v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat); o.location=(x,y,z); o.rotation_euler[2]=rot
    if bev: mod(o,'BEVEL',width=min(bev,w/2.2,d/2.2,h/2.2),segments=seg); [setattr(p,'use_smooth',True) for p in o.data.polygons]; mod(o,'WEIGHTED_NORMAL',keep_sharp=False)
    return o
def soft(x,y,z,w,d,h,mat,r=.06,puff=.03,rot=0,nz=.004):
    """upholstered block: rounded and slightly crowned"""
    o=box(x,y,z,w,d,h,mat,0,rot=rot); mod(o,'BEVEL',width=r,segments=5); s=mod(o,'SUBSURF',levels=0,render_levels=0); o.modifiers.remove(s)
    dg=bpy.context.evaluated_depsgraph_get(); bm=bmesh.new(); bm.from_object(o,dg); bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.12],cuts=8,use_grid_fill=True)
    for v in bm.verts:
        a=max(0,1-(2*v.co.x/w)**2)*max(0,1-(2*v.co.y/d)**2)
        if v.co.z>h*.6: v.co.z+=puff*a
        n=noise.noise(v.co*7+Vector((x,y,z)))*nz; v.co+=v.normal*n if v.normal.length else Vector()
    o.modifiers.clear(); bm.to_mesh(o.data); bm.free(); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
def lathe(x,y,z,prof,mat,seg=64,smooth=True,sub=0):
    v=[(r*math.cos(a),r*math.sin(a),h) for r,h in prof for a in [i/seg*math.tau for i in range(seg)]]
    f=[(j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i) for j in range(len(prof)-1) for i in range(seg)]
    if prof[0][0]>1e-4: f.append(tuple(reversed(range(seg))))
    if prof[-1][0]>1e-4: f.append(tuple((len(prof)-1)*seg+i for i in range(seg)))
    o=mesh('lathe',v,f,mat,smooth); o.location=(x,y,z)
    if smooth: mod(o,'EDGE_SPLIT',split_angle=.7)
    return o
def rprof(r,h,b=.004): return [(r-b,0),(r,b),(r,h-b),(r-b*.3,h-b*.3),(r-b,h)]
def tube(pts,r,mat,res=12,cyc=False):
    c=bpy.data.curves.new('tube','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; c.resolution_u=res; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyc
    for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    c.use_fill_caps=True; return link(bpy.data.objects.new('tube',c),mat)
def grid(w,d,nx,ny,fn,mat,smooth=True):
    v=[fn((i/nx-.5)*w,(j/ny-.5)*d) for j in range(ny+1) for i in range(nx+1)]; q=nx+1
    return mesh('grid',v,[(j*q+i,j*q+i+1,(j+1)*q+i+1,(j+1)*q+i) for j in range(ny) for i in range(nx)],mat,smooth)
def curtain(x0,y0,x1,y1,z0,z1,mat,folds=14,amp=.05,seed=0,nz=30):
    L=math.hypot(x1-x0,y1-y0); tx,ty=(x1-x0)/L,(y1-y0)/L; n=folds*14
    def p(u,w):
        t=u/L+.5; k=(w/(z1-z0)+.5); ph=t*folds*math.tau+1.3*noise.noise(Vector((t*4,seed,k*.8))); a=amp*(.65+.5*noise.noise(Vector((t*7,seed+3,0))))*(1.1-.25*k); s=math.sin(ph)*a+.25*a*math.sin(2*ph+1); e=.02*noise.noise(Vector((t*9,k*2,seed)))
        return (x0+tx*(t*L+.3*a*math.cos(ph))-ty*(s+e),y0+ty*(t*L+.3*a*math.cos(ph))+tx*(s+e),z0+k*(z1-z0))
    return grid(L,z1-z0,n,nz,p,mat)

# ---------- cloth ----------
def freeze(objs,frames):
    s=bpy.context.scene; s.frame_start=1; s.frame_end=frames
    for f in range(1,frames+1): s.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get(); out=[]
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); out.append((o,me))
    for o,me in out: o.modifiers.clear(); o.data=me; [setattr(p,'use_smooth',True) for p in me.polygons]
def collide(o,t=.012): m=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=t; o.collision.cloth_friction=25; return o
def cloth(o,mass=.35,bend=.6,press=None,q=7,self_col=False,shrink=0.):
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=q; s.mass=mass; s.tension_stiffness=s.compression_stiffness=18; s.shear_stiffness=8; s.bending_stiffness=bend; s.air_damping=2; s.shrink_min=shrink
    if press: s.use_pressure=True; s.uniform_pressure_force=press; s.effector_weights.gravity=0
    m.collision_settings.use_collision=not press; m.collision_settings.distance_min=.008; m.collision_settings.use_self_collision=self_col; return o
_p={}
def pillow_mesh(w,h,press=5,seed=0):
    k=(w,h,press,seed)
    if k not in _p:
        n=34; ny=max(8,int(n*h/w)); v=[];f=[];q=n+1
        for s in (1,-1):
            for j in range(ny+1):
                for i in range(n+1): v.append(((i/n-.5)*w,(j/ny-.5)*h,s*.012+.004*noise.noise(Vector((i*.4,j*.4,seed+s)))))
        o2=q*(ny+1)
        for j in range(ny):
            for i in range(n): a=j*q+i; f+=[(a,a+1,a+q+1,a+q),(o2+a+q,o2+a+q+1,o2+a+1,o2+a)]
        rim=[i for i in range(n)]+[j*q+n for j in range(ny)]+[ny*q+i for i in range(n,0,-1)]+[j*q for j in range(ny,0,-1)]
        for a,b in zip(rim,rim[1:]+rim[:1]): f.append((b,a,o2+a,o2+b))
        o=mesh('pillow',v,f); cloth(o,.3,.15,press,5,shrink=-.06); freeze([o],26); _p[k]=o.data; bpy.data.objects.remove(o)
    return _p[k]
def pillow(x,y,z,w,h,mat,tilt=1.2,yaw=0,press=5,seed=0,roll=0):
    me=pillow_mesh(w,h,press,seed).copy(); me.materials.clear(); o=link(bpy.data.objects.new('pillow',me),mat); o.location=(x,y,z); o.rotation_mode='ZXY'; o.rotation_euler=(tilt,roll,yaw); mod(o,'SUBSURF',levels=1,render_levels=2); return o

# ---------- plants ----------
def leaf(L,W,mat,droop=.5,fold=.25):
    n=12
    def p(u,v):
        t=v/L+.5; w=W*math.sin(math.pi*min(1,t*.93+.05))**.8*(1-.25*t); x=u*2*w/2; return (x,t*L*(1-.2*droop*t),abs(x)*fold+L*(.35*t-droop*t*t)+.012*math.sin(t*16)*abs(u))
    return grid(1,L,6,n,p,mat)
def plant(x,y,z,mat,n=26,h=1.2,L=.42,W=.2,stem=None,seed=1,spread=.35):
    r=random.Random(seed); src=[leaf(L*q,W*q,mat,.35+.4*r.random()) for q in (1,.8,1.15)]
    for o in src: o.location=(0,0,-50)
    for i in range(n):
        t=(i+1)/n; a=i*2.399+r.uniform(-.3,.3); o=bpy.data.objects.new('lf',src[i%3].data); link(o); hh=h*(.25+.75*t); rr=spread*(1-.55*t)*r.uniform(.3,.8)
        bx,by=x+math.cos(a)*rr*.35,y+math.sin(a)*rr*.35; px,py=x+math.cos(a)*rr,y+math.sin(a)*rr; tube([(x+R.uniform(-.02,.02),y,z),(bx,by,z+hh*.6),(px,py,z+hh)],.005,stem or mat,6); o.location=(px,py,z+hh); o.rotation_euler=(r.uniform(-.2,.7)+.5*t,r.uniform(-.25,.25),a-math.pi/2); o.scale=[r.uniform(.8,1.15)]*3
def palm(x,y,z,h,lm,tm,seed=1,fr=20,FL=2.4):
    r=random.Random(seed); lean=r.uniform(-.5,.5); prof=[]
    tx=lambda t:(x+lean*t*t,y+lean*.4*t*t,z+h*t)
    c=tube([tx(i/6) for i in range(7)],.12,tm); c.data.bevel_depth=.13
    for i,p in enumerate(c.data.splines[0].bezier_points): p.radius=1.25-.09*i
    vs=[];fs=[]
    for k in (0,):
        for s in (-1,1):
            for i in range(62):
                t=.1+.9*i/62; ll=.62*math.sin(math.pi*(t*.86+.1))**.6; yy=FL*t*(1-.12*t); zz=FL*(.42*t-.72*t*t); a=s*(1.05-.5*t); dx,dy=math.sin(a)*ll,math.cos(a)*ll; b=len(vs); j=r.uniform(-.05,.05)
                vs+=[(0,yy-.018,zz),(0,yy+.018,zz),(dx*.55,yy+dy*.55+.02,zz-.05*ll+j),(dx*.55,yy+dy*.55-.02,zz-.05*ll+j),(dx,yy+dy,zz-.42*ll+j)]; fs+=[(b,b+1,b+2,b+3),(b+3,b+2,b+4)]
    src=mesh('frond',vs,fs,lm); src.location=(0,0,-60)
    top=tx(1)
    for i in range(fr):
        o=bpy.data.objects.new('fr',src.data); link(o); o.location=top; o.rotation_euler=(r.uniform(-.75,.55),r.uniform(-.2,.2),i*2.399); o.scale=[r.uniform(.8,1.1)]*3

# ---------- light, camera, render ----------
def sky(scene,elev,rot,strength=.12,sun=1.,size=.8):
    n=scene.world.node_tree.nodes; l=scene.world.node_tree.links; bg=next(x for x in n if x.type=='BACKGROUND'); s=n.new('ShaderNodeTexSky')
    ids=[e.identifier for e in s.bl_rna.properties['sky_type'].enum_items]; s.sky_type=next(i for i in ('MULTIPLE_SCATTERING','NISHITA') if i in ids)
    s.sun_elevation=math.radians(elev); s.sun_rotation=math.radians(rot); s.sun_intensity=sun; s.sun_size=math.radians(size); l.new(s.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength; return s
def area(loc,size,power,color='#ffffff',look=(0,0,0),portal=False,sy=None):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.color=hexc(color)[:3]; d.size=size
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('a',d); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); d.cycles.is_portal=portal; o.visible_camera=False; return o
def bulb(loc,power,color='#ffc58a',r=.03):
    d=bpy.data.lights.new('b','POINT'); d.energy=power; d.color=hexc(color)[:3]; d.shadow_soft_size=r; o=bpy.data.objects.new('b',d); bpy.context.scene.collection.objects.link(o); o.location=loc; return o
def camera(loc,look,lens=28,fstop=None,focus=None,shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.shift_x,c.shift_y=shift; o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus or (Vector(look)-Vector(loc)).length
    bpy.context.scene.camera=o; return o
def render(path,w,h,samples,exposure=0,wb=6500,contrast='AgX - Medium High Contrast'):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=.015; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=10; c.diffuse_bounces=5; c.glossy_bounces=5; c.transmission_bounces=8; c.transparent_max_bounces=12; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False; c.blur_glossy=.5
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.view_settings.view_transform='AgX'
    try: s.view_settings.look=contrast
    except TypeError: pass
    s.view_settings.use_white_balance=True; s.view_settings.white_balance_temperature=wb
    s.view_settings.exposure=exposure; s.render.image_settings.file_format='PNG'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
def proto(fn):
    """build something once, join it, and return a function that places light copies"""
    sc=bpy.context.scene; before=set(sc.objects); fn(); new=[o for o in sc.objects if o not in before]; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); mats=[]; bm=bmesh.new()
    for o in new:
        if o.type=='LIGHT': continue
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); base=len(mats); ms=list(me.materials) or list(o.data.materials); mats+=ms; n=len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]: f.material_index+=base
    d=bpy.data.meshes.new('proto'); bm.to_mesh(d); bm.free(); [d.materials.append(m) for m in mats]
    for o in new: bpy.data.objects.remove(o)
    def place(x,y,z=0,rot=0,sc_=1):
        o=link(bpy.data.objects.new('i',d)); o.location=(x,y,z); o.rotation_euler[2]=rot; o.scale=[sc_]*3; return o
    return place
def arch_wall(x0,x1,y,h,th,arches,mat):
    """wall along x with arched openings: arches=[(centre,width,spring height,bottom)]"""
    w=box((x0+x1)/2,y,0,x1-x0,th,h,mat,0)
    for c,wd,sp,b in arches:
        n=40; pr=[(c-wd/2,b),(c+wd/2,b)]+[(c+wd/2*math.cos(math.pi*i/n),sp+wd/2*math.sin(math.pi*i/n)) for i in range(n+1)]; k=len(pr); v=[(a,yy,z) for yy in (y-th,y+th) for a,z in pr]; f=[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]
        c_=mesh('cut',v,f); bm=bmesh.new(); bm.from_mesh(c_.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(c_.data); bm.free(); c_.hide_render=True; c_.hide_viewport=False; c_.display_type='WIRE'; mod(w,'BOOLEAN',object=c_,operation='DIFFERENCE',solver='EXACT')
    mod(w,'BEVEL',width=.012,segments=3,limit_method='ANGLE'); return w
def shell(x,y,z,r,h,th,arc,ang,mat,taper=.4):
    v=[];f=[];nA=48;nP=16
    for i in range(nA+1):
        t=i/nA; a=ang+(t-.5)*arc; e=min(1,min(t,1-t)*8)**.5; hh=h*(taper+(1-taper)*math.sin(math.pi*t)**.7)*(.5+.5*e); tt=th*(.4+.6*e)
        for j in range(nP): b=j/nP*math.tau; cx=r+tt*math.cos(b); cz=hh/2+hh/2*(abs(math.sin(b))**.5)*(1 if math.sin(b)>0 else -1); v.append((x+math.cos(a)*cx,y+math.sin(a)*cx,z+cz))
    for i in range(nA):
        for j in range(nP): a=i*nP+j; b=i*nP+(j+1)%nP; f.append((a,b,b+nP,a+nP))
    f+=[tuple(range(nP)),tuple(reversed(range(nA*nP,nA*nP+nP)))]; o=mesh('shell',v,f,mat,True); mod(o,'SUBSURF',levels=1,render_levels=1); return o
def surf(c='#0f6b78',bump=.10,scale=1.1,ior=1.33):
    m=Mat('surf'); v=m.coord((1,1.6,1)); b=m.node('Bump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.25; m.link(m.noise(v,scale,7,.55,.5),b.inputs['Height']); t=m.node('BsdfTransparent'); t.inputs[0].default_value=hexc(c); g=m.node('BsdfGlossy'); g.inputs['Roughness'].default_value=.0; m.link(b.outputs[0],g.inputs['Normal']); f=m.node('Fresnel'); f.inputs[0].default_value=ior; m.link(b.outputs[0],f.inputs['Normal']); x=m.node('MixShader'); m.link(f.outputs[0],x.inputs[0]); m.link(t.outputs[0],x.inputs[1]); m.link(g.outputs[0],x.inputs[2]); m.link(x.outputs[0],m.out.inputs[0]); return m.m
def override(kind,k=2.):
    m=Mat('ov'); e=m.node('Emission'); e.inputs[1].default_value=1
    if kind=='depth':
        c=m.node('CameraData'); d=m.node('Math',operation='DIVIDE'); d.inputs[0].default_value=k; d.use_clamp=True; m.link(c.outputs['View Z Depth'],d.inputs[1]); m.link(d.outputs[0],e.inputs[0])
    elif kind=='normal':
        g=m.node('NewGeometry'); v=m.node('VectorMath',operation='MULTIPLY_ADD'); v.inputs[1].default_value=(.5,.5,.5); v.inputs[2].default_value=(.5,.5,.5); m.link(g.outputs['Normal'],v.inputs[0]); m.link(v.outputs[0],e.inputs[0])
    else: o=m.node('ObjectInfo'); m.link(o.outputs['Color'],e.inputs[0])
    m.link(e.outputs[0],m.out.inputs[0]); return m.m
def flat(path,mat,pct=50,sharp=False):
    s=bpy.context.scene; v=s.view_settings; v.view_transform='Raw'; v.look='None'; v.exposure=0; v.use_white_balance=False; next(x for x in s.world.node_tree.nodes if x.type=='BACKGROUND').inputs[1].default_value=0
    s.render.dither_intensity=0
    s.cycles.samples=1 if sharp else 4; s.cycles.filter_width=.01 if sharp else 1.5; s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False; s.render.resolution_percentage=pct; bpy.context.view_layer.material_override=mat; s.render.filepath=path; bpy.ops.render.render(write_still=True)
def shoot(path,w,h,samples,exposure,wb,k=2.,mask_hide=None,beauty=True):
    """beauty image, then a depth map for the site's camera moves; for the exterior also a mask of which floor is where and a normal map for the line drawing"""
    if beauty: render(path+'.png',w,h,samples,exposure,wb)
    flat(path+'_d.png',override('depth',k),100 if mask_hide is not None else 50)
    if mask_hide is not None:
        flat(path+'_n.png',override('normal'),100)
        for o in mask_hide: o.hide_render=True
        flat(path+'_m.png',override('mask'),50,True)
def ring(a,b,n=120,e=2.7): return [(a*abs(math.cos(t))**(2/e)*(1 if math.cos(t)>=0 else -1),b*abs(math.sin(t))**(2/e)*(1 if math.sin(t)>=0 else -1)) for t in [i/n*math.tau for i in range(n)]]
def prism(pts,z0,z1,mat,x=0,y=0,caps=True,bev=0):
    n=len(pts); v=[(px,py,z) for z in (z0,z1) for px,py in pts]; f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    if caps: f+=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    o=mesh('prism',v,f,mat,True); o.location=(x,y,0); mod(o,'EDGE_SPLIT',split_angle=.9)
    if bev: mod(o,'BEVEL',width=bev,segments=3,limit_method='ANGLE')
    return o
def boxes(items,mat):
    """many plain boxes as one mesh: items=(x,y,z,w,d,h,rot)"""
    v=[];f=[]
    for x,y,z,w,d,h,r in items:
        c,s=math.cos(r),math.sin(r); b=len(v)
        for q in (0,1):
            for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1)): px,py=sx*w/2,sy*d/2; v.append((x+px*c-py*s,y+px*s+py*c,z+q*h))
        f+=[(b+3,b+2,b+1,b),(b+4,b+5,b+6,b+7),(b,b+1,b+5,b+4),(b+1,b+2,b+6,b+5),(b+2,b+3,b+7,b+6),(b+3,b,b+4,b+7)]
    return mesh('boxes',v,f,mat)
