"""Compare two folders of screenshots from shots.py. Usage: python3 engine/tools/visual/diff.py <before> <after> [tolerance]
A pixel counts as changed when a channel differs by more than the tolerance (default 3): a delta of 1-2 on a few
pixels is rasteriser noise. Exits 1 if any screenshot changed or changed size."""
import sys,os
from PIL import Image, ImageChops
a,b=sys.argv[1],sys.argv[2]; bad=0; TOL=int(sys.argv[3]) if len(sys.argv)>3 else 3
for f in sorted(os.listdir(a)):
    A=Image.open(f"{a}/{f}").convert("RGB"); B=Image.open(f"{b}/{f}").convert("RGB")
    if A.size!=B.size: print("SIZE",f,A.size,B.size); bad+=1; continue
    import numpy as np
    D=np.abs(np.asarray(A).astype(int)-np.asarray(B).astype(int)).max(axis=2)
    if (D>TOL).any():  # a delta of 1-2 on a few pixels is rasteriser noise, not a change
        ys,xs=np.nonzero(D>TOL); print("DIFF",f,(int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())),int(D.max())); bad+=1
print(f"{len(os.listdir(a))} shots, {bad} differ")
sys.exit(1 if bad else 0)
