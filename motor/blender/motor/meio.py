"""Cria os quadros que faltam entre dois desenhados, seguindo o movimento da imagem nos dois sentidos. Onde um lado não tem a informação (objeto que cobre ou descobre o fundo), usa o outro.
O movimento e a conferência são feitos em imagem reduzida; só a cor é buscada no tamanho cheio."""
import cv2, numpy as np
E = 2
def fluxo(a, b):
    """movimento de a para b, na imagem reduzida"""
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(1); return d.calc(a, b, None)
def grade(w, h): return np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
def varios(a, b, ts):
    """um quadro para cada instante de ts (0 = a, 1 = b). O movimento só é medido uma vez"""
    h, w = a.shape[:2]; r, l = h // E, w // E; gx, gy = grade(l, r); GX, GY = grade(w, h); ca, cb = [cv2.resize(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), (l, r), interpolation=cv2.INTER_AREA) for x in (a, b)]; ab, ba = fluxo(ca, cb), fluxo(cb, ca)
    pega = lambda im, f: cv2.remap(im, gx + f[..., 0], gy + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); ma, mb = cv2.GaussianBlur(ab, (0, 0), 1 / E), cv2.GaussianBlur(ba, (0, 0), 1 / E); tam = lambda v: E * cv2.magnitude(v[..., 0], v[..., 1])
    def cheio(im, f): f = cv2.resize(f, (w, h), interpolation=cv2.INTER_LINEAR) * E; return cv2.remap(im, GX + f[..., 0], GY + f[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    for t in ts:
        f0 = -t * pega(ab, -t * ma); f1 = -(1 - t) * pega(ba, -(1 - t) * mb)
        # ida e volta têm de se anular; onde não se anulam, aquele lado está escondido
        va, vb = pega(ab, f0), pega(ba, f1); ea = tam(va + pega(ba, f0 + va)); eb = tam(vb + pega(ab, f1 + vb))
        pa = cv2.GaussianBlur(cv2.exp(-ea / 2) + 1e-3, (0, 0), 1.5 / E) * (1 - t); pb = cv2.GaussianBlur(cv2.exp(-eb / 2) + 1e-3, (0, 0), 1.5 / E) * t; p = cv2.resize(pa / (pa + pb), (w, h), interpolation=cv2.INTER_LINEAR)
        yield cv2.blendLinear(cheio(a, f0), cheio(b, f1), p, 1 - p)
def meio(a, b, t=.5): return next(varios(a, b, [t]))
