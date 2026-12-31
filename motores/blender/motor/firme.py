"""Tira o tremido: cada quadro é somado aos vizinhos, alinhados pelo movimento da imagem. Onde não combinam (objeto que passa, faísca), fica o quadro original.
python firme.py <pasta com 00000.png...> <pasta de saída> [vizinhos de cada lado] [tolerância]"""
import os, sys
from pathlib import Path
from multiprocessing import Pool
import cv2, numpy as np
def le(f): return cv2.imread(str(f))
def um(a):
    fs, i, sai, R, tol = a; cv2.setNumThreads(1); c = le(fs[i]); h, w = c.shape[:2]; cz = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); cf = c.astype(np.float32); cb = cv2.GaussianBlur(cf, (0, 0), 1.6); soma = cf.copy(); peso = np.ones((h, w), np.float32); gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    e = 2 if w > 700 else 1; cp = cv2.resize(cz, (w // e, h // e), interpolation=cv2.INTER_AREA)
    for k in range(-R, R + 1):
        if not k or not 0 <= i + k < len(fs): continue
        v = le(fs[i + k]); vp = cv2.resize(cv2.cvtColor(v, cv2.COLOR_BGR2GRAY), (w // e, h // e), interpolation=cv2.INTER_AREA); fl = cv2.resize(d.calc(cp, vp, None), (w, h)) * e
        m = cv2.remap(v, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        dif = np.abs(cv2.GaussianBlur(m, (0, 0), 1.6) - cb).max(2); p = np.exp(-(dif / tol) ** 2) * (1 - .12 * (abs(k) - 1)); soma += m * p[..., None]; peso += p
    cv2.imwrite(str(Path(sai) / Path(fs[i]).name), np.clip(soma / peso[..., None] + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
def firma(fs, sai, R=2, tol=14., n=None):
    Path(sai).mkdir(parents=True, exist_ok=True)
    with Pool(n or os.cpu_count()) as p: list(p.imap_unordered(um, [(fs, i, sai, R, tol) for i in range(len(fs))]))
if __name__ == '__main__': firma(sorted(Path(sys.argv[1]).glob('[0-9]*.png')), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2, float(sys.argv[4]) if len(sys.argv) > 4 else 14.)
