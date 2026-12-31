"""Cria os quadros que faltam entre dois desenhados, seguindo o movimento da imagem nos dois sentidos. Onde um lado não tem a informação (objeto que cobre ou descobre o fundo), usa o outro."""
import cv2, numpy as np
def fluxo(a, b, e=2):
    """movimento de a para b, medido em imagem reduzida e devolvido no tamanho cheio"""
    h, w = a.shape[:2]; d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(0); g = [cv2.resize(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), (w // e, h // e), interpolation=cv2.INTER_AREA) for x in (a, b)]; return cv2.resize(d.calc(g[0], g[1], None), (w, h), interpolation=cv2.INTER_LINEAR) * e
def varios(a, b, ts):
    """um quadro para cada instante de ts (0 = a, 1 = b). O movimento só é medido uma vez"""
    h, w = a.shape[:2]; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); ab, ba = fluxo(a, b), fluxo(b, a); bor = dict(borderMode=cv2.BORDER_REPLICATE); pega = lambda im, f, modo=cv2.INTER_LINEAR: cv2.remap(im, gx + f[..., 0], gy + f[..., 1], modo, **bor); ma, mb = cv2.GaussianBlur(ab, (0, 0), 1), cv2.GaussianBlur(ba, (0, 0), 1)
    for t in ts:
        f0 = -t * pega(ab, -t * ma); f1 = -(1 - t) * pega(ba, -(1 - t) * mb); A, B = pega(a, f0, cv2.INTER_CUBIC).astype(np.float32), pega(b, f1, cv2.INTER_CUBIC).astype(np.float32)
        # ida e volta têm de se anular; onde não se anulam, aquele lado está escondido
        va, vb = pega(ab, f0), pega(ba, f1); ea = np.linalg.norm(va + pega(ba, f0 + va), axis=2); eb = np.linalg.norm(vb + pega(ab, f1 + vb), axis=2)
        pa = cv2.GaussianBlur(np.exp(-ea / 2) + 1e-3, (0, 0), 1.5) * (1 - t); pb = cv2.GaussianBlur(np.exp(-eb / 2) + 1e-3, (0, 0), 1.5) * t; s = pa + pb
        yield np.clip(A * (pa / s)[..., None] + B * (pb / s)[..., None] + .5, 0, 255).astype(np.uint8)
def meio(a, b, t=.5): return next(varios(a, b, [t]))
