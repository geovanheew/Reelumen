"""Decide quais quadros a placa não precisa desenhar. Com os pares prontos, recria cada par a partir dos vizinhos de dois em dois e compara com o desenhado: se bate em todos os pedaços da imagem, o ímpar ao lado, que tem metade da distância, pode ser criado por meio.py.
Roda ao lado de cada Blender, que não tem o OpenCV: lê "antes centro depois" e responde o pior erro de um pedaço, de 0 a 255."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import cv2, numpy as np, meio
LIMITE = 12.  # medido em dois filmes: abaixo disso o pior pedaço real ficou sempre abaixo de 10
_m = {}
def le(f):
    if f not in _m:
        im = cv2.imread(str(f)); h, w = im.shape[:2]; _m[f] = cv2.resize(im, (360, round(360 * h / w)), interpolation=cv2.INTER_AREA)
        while len(_m) > 8: _m.pop(next(iter(_m)))
    return _m[f]
def compara(a, b):
    """maior diferença média num pedaço de 12 x 12, sem contar o grão que sobra da limpeza de ruído"""
    d = np.abs(cv2.GaussianBlur(a, (0, 0), .8).astype(np.float32) - cv2.GaussianBlur(b, (0, 0), .8)).max(2); return float(cv2.blur(d, (12, 12)).max())
def erro(a, c, d): a, c, d = le(a), le(c), le(d); return compara(meio.meio(a, d), c)
if __name__ == '__main__':
    cv2.setNumThreads(1)
    for l in sys.stdin: print(f"{erro(*l.rstrip(chr(10)).split('|')):.2f}", flush=True)
