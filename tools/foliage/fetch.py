# © 2026 Isaac Flake. All Rights Reserved.
import json,sys,urllib.request,os
from concurrent.futures import ThreadPoolExecutor
out=sys.argv[1]; res=sys.argv[2]
UA={'User-Agent':'Mozilla/5.0 asset-fetch'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=100).read()
jobs=[]
for a in sys.argv[3:]:
    f=json.loads(get('https://api.polyhaven.com/files/'+a))
    g=f['gltf'][res]['gltf']; d=os.path.join(out,a); 
    items=[(g['url'],a+'.gltf',g['size'])]+[(v['url'],k,v['size']) for k,v in g['include'].items()]
    print(a,round(sum(i[2] for i in items)/1e6,1),'MB',[os.path.basename(i[1]) for i in items])
    if '--list' in os.environ.get('M',''): continue
    for u,p,s in items:
        p=os.path.normpath(os.path.join(d,p)); assert p.startswith(os.path.abspath(out)); os.makedirs(os.path.dirname(p),exist_ok=True); jobs.append((u,p))
def dl(j):
    if not os.path.exists(j[1]): open(j[1],'wb').write(get(j[0]))
with ThreadPoolExecutor(8) as ex: list(ex.map(dl,jobs))
