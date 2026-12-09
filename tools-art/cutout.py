"""One-off preprocessing: turn the generated JPEGs (creature on flat dark navy) into transparent WebP cut-outs.
Flood-fills the background from the image border, softens the edge, and saves 768px WebP files."""
import sys, glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC = 'art-src'; DST = 'web/public/art/base'
os.makedirs(DST, exist_ok=True)
for f in sorted(glob.glob(f'{SRC}/*.jpg')):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    # background colour = median of the border pixels
    border = np.concatenate([a[:6].reshape(-1,3), a[-6:].reshape(-1,3), a[:,:6].reshape(-1,3), a[:,-6:].reshape(-1,3)])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    near = dist < 26
    lab, n = ndi.label(near)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:,0], lab[:,-1]]))) - {0}
    bgmask = np.isin(lab, list(edge_labels))
    # enclosed pockets that are essentially pure background colour (gaps between legs, horns, etc.)
    pockets = (dist < 9) & ~bgmask
    bgmask |= ndi.binary_opening(pockets, iterations=1)
    fg = ~bgmask
    fg = ndi.binary_opening(fg, iterations=1)            # remove specks
    lab2, n2 = ndi.label(fg)
    if n2 > 1:                                           # keep islands bigger than 40 px (embers, sparks)
        sizes = ndi.sum(fg, lab2, range(1, n2 + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s >= 40]
        fg = np.isin(lab2, keep)
    alpha = ndi.gaussian_filter(fg.astype(np.float32), 1.1)
    alpha = np.clip((alpha - 0.35) / 0.5, 0, 1)
    # soft glow: keep faint bright halos (flames, sparks) semi-transparent instead of cutting them hard
    glow = np.clip((dist - 26) / 50, 0, 1) * ndi.binary_dilation(fg, iterations=6)
    alpha = np.maximum(alpha, glow * 0.85)
    # un-premultiply edges slightly towards the creature colour to avoid dark fringes
    rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
    out = Image.fromarray(rgba, 'RGBA').resize((768, 768), Image.LANCZOS)
    out.save(f'{DST}/{name}.webp', 'WEBP', quality=88, method=6)
    print(name, 'bg', bg.astype(int).tolist(), 'fg%', round(100 * fg.mean(), 1))
