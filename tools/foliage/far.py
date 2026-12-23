# © 2026 Isaac Flake. All Rights Reserved.

import sys,numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
S=sys.argv[1]
A=np.concatenate([np.concatenate([np.array(Image.open(f"{S}/out/imp_{k}{i}.png").convert("RGBA").resize((512,512))) for i in range(4)],1) for k in("broad","fir")],0)
idx=distance_transform_edt(A[...,3]<200,return_distances=False,return_indices=True); A[...,:3]=A[idx[0],idx[1],:3]
Image.fromarray(A).save(S+"/out/far.webp",quality=84,alpha_quality=88,exact=True)
