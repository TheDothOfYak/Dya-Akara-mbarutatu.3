# © 2026 Isaac Flake. All Rights Reserved.
# grow light trees (bark tubes + real-branch cards), three detail levels, export GLB, bake far pictures
import bpy,sys,numpy as np,math,addon_utils
S=sys.argv[-1]; TAU=math.tau
nrm=lambda v:v/(np.linalg.norm(v)+1e-9)
class M:
    def __init__(s): s.P=[];s.N=[];s.U=[];s.C=[];s.F=[]
    def add(s,P,N,U,C,F):
        b=len(s.P); s.P+=list(P); s.N+=list(N); s.U+=list(U); s.C+=list(C); s.F+=[[i+b for i in f] for f in F]
def tube(m,pts,rad,sides,vs=1.0,ao=lambda p:1.):
    pts=np.array(pts); n=len(pts); T=np.gradient(pts,axis=0); a=nrm(np.cross(T[0],[.3,.9,.1])); P=[];N=[];U=[];C=[];F=[]; L=0
    for i in range(n):
        t=nrm(T[i]); a=nrm(a-t*a.dot(t)); b=np.cross(t,a)
        if i: L+=np.linalg.norm(pts[i]-pts[i-1])
        for k in range(sides+1):
            th=k/sides*TAU; d=a*math.cos(th)+b*math.sin(th); r=rad[i]
            if i==0 and rad[0]>.2: r*=1+.25*math.sin(th*3+1)+.12*math.sin(th*5)
            P.append(pts[i]+d*r); N.append(d); U.append((k/sides*max(1,round(rad[0]*TAU/1.1)),L/1.1*vs)); C.append((ao(pts[i]),0,0,1))
    s1=sides+1
    for i in range(n-1):
        for k in range(sides): F+=[(i*s1+k,i*s1+k+1,(i+1)*s1+k+1),(i*s1+k,(i+1)*s1+k+1,(i+1)*s1+k)]
    m.add(P,N,U,C,F)
def card(m,base,up,side,w,h,cell,bend,segs,nf,aof,ph):
    # a strip from base along up, bending toward 'bend'; cell=(col,row) in a 4x3 atlas
    P=[];N=[];U=[];C=[];F=[]; u0,v0=cell[0]/4,cell[1]/3; e=.004
    for i in range(segs+1):
        t=i/segs; c=base+up*h*t+bend*h*t*t
        for k in(0,1):
            p=c+side*w*(k-.5); P.append(p); N.append(nf(p)); U.append((u0+e+(.25-2*e)*k,1-(v0+1/3-e-(1/3-2*e)*t))); C.append((aof(p),min(1.,.35+.65*t),ph,1))
    for i in range(segs): F+=[(2*i,2*i+1,2*i+3),(2*i,2*i+3,2*i+2)]
    m.add(P,N,U,C,F)
def broad(seed,H=10.,row=0,spread=1.,sizes=1.):
    r=np.random.default_rng(seed); segs=[]; tips=[]
    def go(p,d,L,R,lev,w):
        n=5 if lev==0 else 4; pts=[p]; q=p.copy(); dd=d.copy()
        for i in range(n):
            dd=nrm(dd+r.normal(0,.13 if lev else .07,3)+np.array([0,0,.07 if lev else .03])); q=q+dd*L/n; pts.append(q)
        R1=R*(.62 if lev==0 else .5); segs.append((pts,np.linspace(R,R1,n+1)*(np.array([1.45,1.05]+[1]*(n-1)) if lev==0 else 1),lev))
        if lev>=2: tips.extend([(pts[k],dd,lev) for k in((2,4) if lev==2 else (2,4))])
        if lev==3: return
        k=[r.integers(4,6),r.integers(3,5),r.integers(2,4)][lev]; az0=r.uniform(0,TAU)
        a=nrm(np.cross(dd,[.2,.3,.93])); b=np.cross(dd,a)
        for j in range(k):
            az=az0+j/k*TAU+r.normal(0,.3); an=(r.uniform(.45,.95) if lev==0 else r.uniform(.4,.9))*spread
            nd=nrm(dd*math.cos(an)+(a*math.cos(az)+b*math.sin(az))*math.sin(an)); at=pts[-1] if lev==0 and j<3 else pts[r.integers(max(1,n-2),n+1)]
            go(at,nd,L*r.uniform(.6,.82) if lev else H*r.uniform(.22,.3),R1*r.uniform(.55,.75),lev+1,w)
        if lev==0: go(pts[-1],nrm(dd+r.normal(0,.12,3)),H*.27,R1*.8,1,w)
    go(np.zeros(3),nrm(np.array([r.normal(0,.05),r.normal(0,.05),1])),H*.33,H*.032,0,1)
    T=np.array([t[0] for t in tips]); z0=T[:,2].min(); ctr=np.array([T[:,0].mean(),T[:,1].mean(),T[:,2].mean()-.06*H]); rr=np.abs(T-ctr).max(0)*1.12+.5
    dep=lambda p:np.linalg.norm((p-ctr)/rr)
    nf=lambda p:nrm((p-ctr)/rr+np.array([0,0,.25])); aof=lambda p:float(np.clip(.34+.66*dep(p)**1.6,.3,1)*np.clip(.72+.28*(p[2]-ctr[2])/rr[2]+.1,.55,1))
    def leaves(m,frac,scale,sg):
        for p,d,l in tips:
            if r.random()>frac: continue
            o=nrm(p-ctr+1e-3); up=nrm(o*.8+d*.5+r.normal(0,.35,3)); side=nrm(np.cross(up,r.normal(0,1,3))); w=H*.2*scale*sizes*r.uniform(.8,1.25)
            card(m,p-up*w*.42,up,side,w,w,(int(r.integers(4)),row),np.array([0,0,-.12]),sg,nf,aof,float(r.random()))
    bark=M();leaf=M();b1=M();l1=M()
    for pts,rad,lev in segs:
        if lev<3 : tube(bark,pts,rad,[9,6,4][lev])
        elif r.random()<.5: tube(bark,pts[::2],rad[::2],3)
        if lev<2: tube(b1,pts[::2] if lev else pts,rad[::2] if lev else rad,[6,3][lev])
    leaves(leaf,1.,1.,2); leaves(leaf,.7,.9,1); leaves(l1,.6,1.45,1)
    return bark,leaf,b1,l1
def conifer(seed,H=14.,R=2.9,bare=.1):
    r=np.random.default_rng(seed); bark=M();leaf=M();b1=M();l1=M()
    pts=[np.array([math.sin(i*.9+seed)*.05,math.cos(i*.7+seed)*.05,H*i/8]) for i in range(9)]; rad=np.linspace(H*.021,.02,9); rad[0]*=1.4
    tube(bark,pts,rad,8); tube(b1,pts[::4],rad[::4],5)
    def put(m,step,wd,two,sg):
        z=H*bare; az=r.uniform(0,TAU)
        while z<H*.985:
            t=(z/H-bare)/(1-bare); L=R*(1-t)**.78*r.uniform(.78,1.15)*(.75+.25*min(1,t*7))+.25; az+=2.39996+r.normal(0,.25); o=np.array([math.cos(az),math.sin(az),0])
            el=-.28+.75*t+r.normal(0,.08); up=nrm(o*math.cos(el)+np.array([0,0,math.sin(el)])); s0=np.array([-math.sin(az),math.cos(az),0]); v0=np.cross(up,s0)
            p=np.array([0,0,z]); nf=lambda q:nrm(np.array([q[0],q[1],0])*1.1+np.array([0,0,.5+.25*R]));
            aof=lambda q,L=L,z=z:float(np.clip(.32+.68*(math.hypot(q[0],q[1])/(R*(1-min(.97,(q[2]/H)))**.78+.2))**1.1,.28,1)*(.8+.2*t))
            for roll in((r.uniform(-.35,.35),1.25+r.uniform(-.3,.3)) if two else(r.uniform(.2,.9)*r.choice([-1,1]),)):
                sd=s0*math.cos(roll)+v0*math.sin(roll); card(m,p,up,sd,L*wd*(1 if roll<1 else .72),L*1.04,(int(r.integers(4)),1),np.array([0,0,-.1+.16*t]),sg,nf,aof,float(r.random()))
            z+=step*(1-.45*t)
    put(leaf,H*.0088,.98,True,3); put(l1,H*.0135,1.35,False,1)
    p=np.array([0,0,H*.93]); nf=lambda q:np.array([0,0,1.])
    for m in(leaf,l1):
        for a in(0,1.57): card(m,p,np.array([0,0,1.]),np.array([math.cos(a),math.sin(a),0]),.7,H*.085,(1,1),np.zeros(3),1,nf,lambda q:1.,.5)
    return bark,leaf,b1,l1
bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles'); sc=bpy.context.scene
def mat(name,img,leaf):
    m=bpy.data.materials.new(name); 
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=bpy.data.images.load(img); vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'
    sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vc.outputs[0],sp.inputs[0]); sca=nt.nodes.new('ShaderNodeVectorMath'); sca.operation='SCALE'; nt.links.new(tx.outputs[0],sca.inputs[0]); nt.links.new(sp.outputs[0],sca.inputs['Scale'])
    df=nt.nodes.new('ShaderNodeBsdfDiffuse'); em=nt.nodes.new('ShaderNodeEmission'); nt.links.new(sca.outputs[0],df.inputs[0]); nt.links.new(sca.outputs[0],em.inputs[0]); fin=df
    if leaf:
        tl=nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(sca.outputs[0],tl.inputs[0]); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.35; nt.links.new(df.outputs[0],mx.inputs[1]); nt.links.new(tl.outputs[0],mx.inputs[2]); fin=mx
    al=nt.nodes.new('ShaderNodeMixShader'); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); nt.links.new(tr.outputs[0],al.inputs[1]); nt.links.new(fin.outputs[0],al.inputs[2])
    if leaf:
        th=nt.nodes.new('ShaderNodeMath'); th.operation='GREATER_THAN'; th.inputs[1].default_value=.45; nt.links.new(tx.outputs[1],th.inputs[0]); nt.links.new(th.outputs[0],al.inputs[0])
    else: al.inputs[0].default_value=1
    nt.links.new(al.outputs[0],out.inputs[0]); return m,(nt,al,fin,em)
BK,bk=mat('bark',S+'/../bark_a.jpg' if False else '/home/user/Dya-Akara-mbarutatu.3/rpg/assets/tex/bark_a.jpg',False); LF,lf=mat('leaf',S+'/out/leaves.png',True)
def obj(m,name,mt):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in m.P],[],m.F); u=me.uv_layers.new(name='UVMap'); li=np.array(m.F).reshape(-1); u.data.foreach_set('uv',np.array(m.U,np.float32)[li].reshape(-1))
    ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.array(m.C,np.float32).reshape(-1)); me.color_attributes.active_color=ca
    me.materials.append(mt); me.polygons.foreach_set('use_smooth',[True]*len(m.F)); me.normals_split_custom_set_from_vertices([tuple(x) for x in m.N]); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
K={}
for i in range(4): K[f'broad{i}']=broad([11,24,37,52][i],10,0,[1,1.15,.9,1.1][i])
for i in range(4): K[f'fir{i}']=conifer([3,8,14,21][i],14,[3.5,4.0,3.0,3.6][i],[.1,.06,.16,.22][i])
O={}
for k,(a,b,c,d) in K.items():
    O[k]=[obj(a,k+'_0_bark',BK),obj(b,k+'_0_leaf',LF),obj(c,k+'_1_bark',BK),obj(d,k+'_1_leaf',LF)]; print('#',k,[len(x.F) for x in(a,b,c,d)],np.round(np.abs(np.array(b.P)).max(0),1))
bpy.ops.export_scene.gltf(filepath=S+'/out/trees.glb',export_materials='PLACEHOLDER',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_yup=True,export_apply=True) if True else None
import os; print('#glb',os.path.getsize(S+'/out/trees.glb'))
sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=4; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.cycles.transparent_max_bounces=32
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.clip_end=300; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; co.rotation_euler=(math.pi/2,0,0)
allm=[o for v in O.values() for o in v]
# far pictures: lit by nothing, just colour x crown shade
for nt,al,fin,em in(bk,lf): nt.links.new(em.outputs[0],al.inputs[2])
sc.cycles.samples=12
for k,v in O.items():
    for o in allm:o.hide_render=o not in v[:2]
    H=10 if k[0]=='b' else 14; W=1.15*H if k[0]=='b' else .56*H; top=H*1.12 if k[0]=='b' else H*1.03
    sc.render.resolution_x=512; sc.render.resolution_y=512; asp=sc.render.resolution_x/512; cam.ortho_scale=max(top,top*asp); cam.ortho_scale=[14.,14.5][k[0]=='f']; top=cam.ortho_scale; co.location=(0,-100,top/2-.01); sc.render.filepath=f'{S}/out/imp_{k}.png'; bpy.ops.render.render(write_still=True)
# a sunlit look at them all
for nt,al,fin,em in(bk,lf): nt.links.new(fin.outputs[0],al.inputs[2])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
L=bpy.data.lights.new('s','SUN'); L.energy=4.5; L.color=(1,.9,.75); so=bpy.data.objects.new('s',L); so.rotation_euler=(.9,0,.7); sc.collection.objects.link(so)
for i,(k,v) in enumerate(O.items()):
    for j,o in enumerate(v): o.hide_render=False; o.location=((i%8)*10.5-37,0,16 if j<2 else 0)
sc.render.film_transparent=False; sc.render.resolution_x=1680; sc.render.resolution_y=660; cam.ortho_scale=84; co.location=(0,-120,15.6); sc.cycles.samples=16; sc.render.filepath=S+'/out/look.png'; bpy.ops.render.render(write_still=True)
