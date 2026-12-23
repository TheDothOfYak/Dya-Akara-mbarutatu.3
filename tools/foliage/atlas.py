# © 2026 Isaac Flake. All Rights Reserved.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
S=sys.argv[1]
def cell(n,c):
    im=np.array(Image.open(f'{S}/cards/{n}.png').convert('RGBA').resize((c-8,c-8),Image.LANCZOS)); o=np.zeros((c,c,4),np.uint8); o[4:-4,4:-4]=im; o[-4:]=o[-5]
    return o
def make(rows,c,out):
    A=np.concatenate([np.concatenate([cell(n,c) for n in r],1) for r in rows],0)
    a=A[...,3]; idx=distance_transform_edt(a<200,return_distances=False,return_indices=True); A[...,:3]=A[idx[0],idx[1],:3]
    Image.fromarray(A).save(f'{S}/out/{out}.png')
    Image.fromarray(A).save(f'{S}/out/{out}.webp',quality=86,alpha_quality=90,exact=True); print(out,A.shape,[ [round(float(x),3) for x in (cell(n,c)[...,:3][cell(n,c)[...,3]>200]/255.).mean(0)] for r in rows for n in r][:4])
import os; os.makedirs(S+'/out',exist_ok=True)
make([['tree_small_02_0','tree_small_02_1','tree_small_02_2','tree_small_02_3'],['fir_10','fir_11','fir_20','fir_21'],['island_tree_02_0','island_tree_02_1','island_tree_02_2','island_tree_02_3']],512,'leaves')
g='g_grass_medium_0'
make([[g+'1_mid_a',g+'1_mid_b',g+'1_tall_a',g+'1_tall_b',g+'2_02_c',g+'2_02_d',g+'2_02_e',g+'1_large_a'],['g_celandine_01_c','g_celandine_01_d','g_dandelion_01_a','g_flower_heliophila_medium','g_flower_heliophila_small','g_fern_02_a','g_fern_02_b',g+'1_mid_a']],256,'ground')
