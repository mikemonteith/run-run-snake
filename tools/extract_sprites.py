import sys
from PIL import Image, ImageFilter
import numpy as np
"""Crop the hand-drawn snake and mouse out of the scan onto transparent PNGs.

Usage: python3 tools/extract_sprites.py SnakeAndMouse.jpeg assets
Needs Pillow and numpy. Boxes are in source-scan pixel coordinates.
"""
src, outdir = sys.argv[1], sys.argv[2]
img = Image.open(src).convert('RGB')
im = np.asarray(img).astype(float)

def extract(box, name, pad=8, min_area=40, fade_bottom=0):
    x0,y0,x1,y1 = box
    rgb = im[y0:y1, x0:x1]
    dark = 255 - rgb.min(axis=2)                 # how far from paper white
    alpha = np.clip((dark - 28) / 45.0, 0, 1)    # soft edge
    # drop small specks: label connected ink components
    from collections import deque
    mask = alpha > 0.3
    h, w = mask.shape
    seen = np.zeros_like(mask)
    keep = np.zeros_like(mask)
    for sy in range(h):
        for sx in range(w):
            if mask[sy,sx] and not seen[sy,sx]:
                q = deque([(sy,sx)]); seen[sy,sx]=True; comp=[]
                while q:
                    y,x = q.popleft(); comp.append((y,x))
                    for dy in (-2,-1,0,1,2):
                        for dx in (-2,-1,0,1,2):
                            ny,nx=y+dy,x+dx
                            if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not seen[ny,nx]:
                                seen[ny,nx]=True; q.append((ny,nx))
                if len(comp) >= min_area:
                    for y,x in comp: keep[y,x]=True
    # grow keep mask a little so soft edges survive
    km = Image.fromarray((keep*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))
    alpha = alpha * (np.asarray(km) > 0)
    ys, xs = np.nonzero(alpha > 0.05)
    by0, by1 = max(ys.min()-pad,0), min(ys.max()+pad+1,h)
    bx0, bx1 = max(xs.min()-pad,0), min(xs.max()+pad+1,w)
    # un-blend from white paper so edges keep the pencil colour instead of a pale halo
    a = np.maximum(alpha, 0.35)[..., None]
    rgb = np.clip((rgb - 255*(1-a)) / a, 0, 255)
    if fade_bottom:  # soften a hard crop edge (e.g. head cut off from its body)
        ramp = np.clip((h - 1 - np.arange(h)) / fade_bottom, 0, 1)
        alpha = alpha * ramp[:, None]
    out = np.dstack([rgb, alpha*255]).astype(np.uint8)[by0:by1, bx0:bx1]
    Image.fromarray(out, 'RGBA').save(f"{outdir}/{name}.png")
    print(name, out.shape, 'source box', (x0+bx0, y0+by0, x0+bx1, y0+by1))

extract((180, 385, 420, 820), 'snake')
extract((1200, 720, 1900, 1120), 'mouse')
# head only (tongue + head), for the game's snake head
extract((180, 385, 420, 612), 'snake-head', fade_bottom=30)
