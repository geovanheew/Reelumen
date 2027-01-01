"""Tira o tremido: cada quadro é somado aos vizinhos, alinhados pelo movimento da imagem. Onde não combinam (objeto que passa, faísca), fica o quadro original.
python firme.py <pasta com 00000.png...> <pasta de saída> [vizinhos de cada lado] [tolerância]"""
import os, sys
from pathlib import Path
from multiprocessing import Pool
import cv2, numpy as np
_lidos = {}
def le(f, e):
    """(quadro, cinza reduzido, cor reduzida e suavizada). Cada quadro serve a cinco vizinhos: guarda os últimos em vez de reler"""
    if f not in _lidos:
        v = cv2.imread(str(f)); h, w = v.shape[:2]; _lidos[f] = (v, cv2.resize(cv2.cvtColor(v, cv2.COLOR_BGR2GRAY), (w // e, h // e), interpolation=cv2.INTER_AREA), suave(v))
        while len(_lidos) > 7: _lidos.pop(next(iter(_lidos)))
    return _lidos[f]
def suave(v): h, w = v.shape[:2]; return cv2.GaussianBlur(cv2.resize(v, (w // 2, h // 2), interpolation=cv2.INTER_AREA).astype(np.float32), (0, 0), .75)
def um(a, nome=None):
    """os pesos são suaves: calculados na metade do tamanho, dão a mesma imagem em metade do tempo"""
    fs, i, sai, R, tol = a; cv2.setNumThreads(1); h, w = cv2.imread(str(fs[i])).shape[:2] if str(fs[i]) not in _lidos else _lidos[str(fs[i])][0].shape[:2]; e = 2 if w > 700 else 1
    c, cp, cb = le(str(fs[i]), e); soma = c.astype(np.float32); peso = np.ones((h, w), np.float32); gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    for k in range(-R, R + 1):
        if not k or not 0 <= i + k < len(fs): continue
        v, vp, _ = le(str(fs[i + k]), e); fl = cv2.resize(d.calc(cp, vp, None), (w, h)) * e; m = cv2.remap(v, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        D = cv2.absdiff(suave(m), cb); dif = cv2.max(cv2.max(D[..., 0], D[..., 1]), D[..., 2]); p = cv2.resize(cv2.exp(-(dif / tol) ** 2) * (1 - .12 * (abs(k) - 1)), (w, h), interpolation=cv2.INTER_LINEAR)
        soma += cv2.multiply(m, cv2.merge((p, p, p)), dtype=cv2.CV_32F); peso += p
    cv2.imwrite(str(Path(sai) / (nome or Path(fs[i]).name)), cv2.convertScaleAbs(cv2.divide(soma, cv2.merge((peso, peso, peso)))), [cv2.IMWRITE_PNG_COMPRESSION, 1])
def firma(fs, sai, R=2, tol=14., n=None):
    Path(sai).mkdir(parents=True, exist_ok=True)
    with Pool(n or os.cpu_count()) as p: list(p.imap_unordered(um, [(fs, i, sai, R, tol) for i in range(len(fs))]))
if __name__ == '__main__': firma(sorted(Path(sys.argv[1]).glob('[0-9]*.png')), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2, float(sys.argv[4]) if len(sys.argv) > 4 else 14.)
