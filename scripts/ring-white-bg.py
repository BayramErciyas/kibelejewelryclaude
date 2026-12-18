# Arka planı beyaz yapar: isnet ∪ u2net maskesi; yüzük pikselleri olduğu gibi kalır.
import sys, numpy as np
from PIL import Image
from rembg import new_session, remove
from skimage import measure
from scipy import ndimage
P=["CPUExecutionProvider"]
S=[new_session("isnet-general-use",providers=P), new_session("u2net",providers=P)]
for src,dst in zip(sys.argv[1::2], sys.argv[2::2]):
    im=Image.open(src).convert("RGB"); a=np.asarray(im,dtype=float)
    m=np.maximum(*[np.asarray(remove(im,session=s,only_mask=True),dtype=float)/255 for s in S])
    h,w=m.shape; k=max(8,h//40)
    bg=np.median(np.concatenate([a[:k,:k],a[:k,-k:],a[-k:,:k],a[-k:,-k:]]).reshape(-1,3),0)
    # Halkanın içi gibi kapalı, düz, arka plan renginde büyük bölgeler de arka plandır.
    g=a.mean(2); sd=np.sqrt(np.maximum(ndimage.uniform_filter(g**2,9)-ndimage.uniform_filter(g,9)**2,0))
    cand=(np.abs(a-bg).max(2)<10)&(sd<2.5)&(m>0.5)
    lab=measure.label(cand)
    for r in measure.regionprops(lab):
        if r.area>0.012*h*w and r.solidity>0.85: m[lab==r.label]=0
    out=a*m[...,None]+255*(1-m[...,None])
    Image.fromarray(out.round().clip(0,255).astype(np.uint8)).save(dst)
    print(dst, bg.round())
