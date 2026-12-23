# © 2026 Isaac Flake. All Rights Reserved.
# bake flat cut-out pictures (colour + alpha) of real branches/grass, seen from the side
import bpy,sys,numpy as np
from mathutils import Vector
import addon_utils
S,job=sys.argv[-2:]
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def reset(src):
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
    bpy.ops.import_scene.gltf(filepath=f'{S}/ph/{src}/{src}.gltf')
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=24; sc.cycles.use_denoising=False
    sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.threads_mode='FIXED'; sc.render.threads=4
    sc.render.image_settings.color_mode='RGBA'
    for m in bpy.data.materials:
        if not m.node_tree: continue
        nt=m.node_tree; b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not b: continue
        out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); em=nt.nodes.new('ShaderNodeEmission'); ao=nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=AO; ao.samples=8
        mx=nt.nodes.new('ShaderNodeMath'); mx.operation='MULTIPLY_ADD'; mx.inputs[1].default_value=.6; mx.inputs[2].default_value=.42
        mul=nt.nodes.new('ShaderNodeVectorMath'); mul.operation='SCALE'
        l=b.inputs['Base Color'].links
        if l: nt.links.new(l[0].from_socket,mul.inputs[0])
        nt.links.new(ao.outputs['AO'],mx.inputs[0]); nt.links.new(mx.outputs[0],mul.inputs['Scale']); nt.links.new(mul.outputs[0],em.inputs[0]); 
        tr=nt.nodes.new('ShaderNodeBsdfTransparent'); ms=nt.nodes.new('ShaderNodeMixShader'); th=nt.nodes.new('ShaderNodeMath'); th.operation='GREATER_THAN'; th.inputs[1].default_value=.012
        bw=nt.nodes.new('ShaderNodeRGBToBW')
        if l: nt.links.new(l[0].from_socket,bw.inputs[0])
        nt.links.new(bw.outputs[0],th.inputs[0]); nt.links.new(th.outputs[0],ms.inputs[0]); nt.links.new(tr.outputs[0],ms.inputs[1]); nt.links.new(em.outputs[0],ms.inputs[2]); nt.links.new(ms.outputs[0],out.inputs[0])
    return sc
def grab(o):
    me=o.data; me.calc_loop_triangles(); n=len(me.loop_triangles)
    v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    t=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
    l=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('loops',l)
    m=np.empty(n,np.int32); me.loop_triangles.foreach_get('material_index',m)
    uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)[l].reshape(n,3,2)
    M=np.array(o.matrix_world); v=v@M[:3,:3].T+M[:3,3]
    return v,t,m,uv,list(me.materials)
def comps(v,t):
    # weld by position so split vertices still join
    _,w=np.unique(np.round(v,5),axis=0,return_inverse=True); w=w.ravel(); tw=w[t]
    g=coo_matrix((np.ones(len(t)*2),(np.r_[tw[:,0],tw[:,1]],np.r_[tw[:,1],tw[:,2]])),shape=(w.max()+1,)*2)
    return connected_components(g,directed=False)[1][tw[:,0]]
def build(v,t,m,uv,mats,keep,rot):
    t2=t[keep]; P=(v[t2].reshape(-1,3))@rot.T; me=bpy.data.meshes.new('x'); me.from_pydata(P,[],np.arange(len(P)).reshape(-1,3))
    ul=me.uv_layers.new(); ul.data.foreach_set('uv',uv[keep].reshape(-1)); [me.materials.append(x) for x in mats]; me.polygons.foreach_set('material_index',m[keep])
    o=bpy.data.objects.new('x',me); bpy.context.scene.collection.objects.link(o); return o,P
def shot(sc,P,name,W=512,H=512,pad=1.03,base=False,only=None):
    lo,hi=P.min(0),P.max(0); w,h=(hi[0]-lo[0])*pad,(hi[2]-lo[2])*pad
    asp=W/H; s=max(w/asp,h); cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(s*asp,s); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co)
    cz=lo[2]+s/2-0.002 if base else (lo[2]+hi[2])/2
    co.location=((lo[0]+hi[0])/2,-50,cz); co.rotation_euler=(np.pi/2,0,0); cam.clip_end=200; sc.camera=co
    for o in sc.objects:
        if o.type=='MESH': o.hide_render=(o is not only)
    sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.filepath=f'{S}/cards/{name}.png'; bpy.ops.render.render(write_still=True); print('#',name,round(s*asp,3),round(s,3))
AO=.12
if job in('island_tree_02','tree_small_02'):
    AO=.1; sc=reset(job); o=next(o for o in sc.objects if o.type=='MESH'); v,t,m,uv,mats=grab(o); names=[x.name for x in mats]; print(names)
    leaf=np.isin(m,[i for i,n in enumerate(names) if 'leaves' in n]); tw=np.isin(m,[i for i,n in enumerate(names) if 'branch' in n])
    c=v[t].mean(1); lab=comps(v,t); k=lab.max()+1; cnt=np.bincount(lab,minlength=k); cc=np.stack([np.bincount(lab,c[:,i],k)/cnt for i in range(3)],1)[lab]
    ctr=c[leaf].mean(0); L=c[leaf]; rng=np.random.default_rng(5); R=.42 if job[0]=='i' else .5
    d=np.linalg.norm(L-ctr,axis=1); cand=L[(d>np.percentile(d,70))&(d<np.percentile(d,97))]; cand=cand[rng.choice(len(cand),500)]
    from scipy.spatial import cKDTree
    T=cKDTree(L[::7]); dens=np.array([len(x) for x in T.query_ball_point(cand,R*.8)]); order=np.argsort(-dens); pick=[]
    for i in order[20:]:
        if all(np.linalg.norm(cand[i]-cand[j])>R*1.5 for j in pick): pick.append(i)
        if len(pick)==4: break
    for n,i in enumerate(pick):
        p=cand[i]; out=p-ctr; out/=np.linalg.norm(out)
        a=np.cross(out,[0,0,1]); a/=np.linalg.norm(a); f=np.cross(a,out)   # x=a, z=out (tip up), y=f
        rot=np.stack([a,f,out]); q=(cc-p)@rot.T; e=(q[:,0]/R)**2+(q[:,1]/(R*.55))**2+(q[:,2]/(R*1.05))**2
        qt=(c-p)@rot.T; et=(qt[:,0]/R)**2+(qt[:,1]/(R*.6))**2+((qt[:,2]+R*.15)/(R*1.0))**2
        keep=(leaf&(e<1))|(tw&(et<.8)); ob,P=build(v,t,m,uv,mats,keep,rot); shot(sc,P,f'{job}_{n}',only=ob)
elif job=='fir_sapling':
    AO=.05; sc=reset(job)
    for n,o in enumerate(sorted((o for o in sc.objects if o.type=='MESH'),key=lambda o:o.name)):
        v,t,m,uv,mats=grab(o); c=v[t].mean(1)-np.array(o.matrix_world.translation); 
        for k,ang in enumerate((0,1.2)):
            rot=np.array([[np.cos(ang),-np.sin(ang),0],[np.sin(ang),np.cos(ang),0],[0,0,1.]]); q=c@rot.T
            keep=np.abs(q[:,1])<.2; ob,P=build(v-np.array(o.matrix_world.translation),t,m,uv,mats,keep,rot); shot(sc,P,f'fir_{n}{k}',base=True,only=ob)
elif job=='grass':
    for src,names in (('grass_medium_01',['mid_a','tall_a','tall_b','mid_b','large_a']),('grass_medium_02',['02_c','02_d','02_e']),('celandine_01',['_c_','_d_']),('dandelion_01',['_a_']),('flower_heliophila',['medium','small']),('fern_02',['_a','_b'])):
        AO=.05; sc=reset(src)
        for nm in names:
            o=next(o for o in sc.objects if o.type=='MESH' and nm in o.name[len(src)-3:]); v,t,m,uv,mats=grab(o); v=v-np.array(o.matrix_world.translation)
            ob,P=build(v,t,m,uv,mats,np.ones(len(t),bool),np.eye(3)); shot(sc,P,f'g_{src}_{nm.strip("_")}',256,256,base=True,only=ob)
