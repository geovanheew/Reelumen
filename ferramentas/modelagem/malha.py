"""Malhas em Python: formas prontas, materiais com textura e gravação do .glb, sem programa de 3D.
Um modelo é um arquivo modelos/<nome>.py assim:

    from malha import *
    MATS['azul'] = ('#2f5d8a', 0, .6, 'tinta')              # cor, metal 0..1, aspereza 0..1, textura: tinta, metal, liso ou None
    add('corpo', 'azul', caixa(2, 1, 4, (0, .5, 0)))         # peça, material, formas
    add('roda_1', 'borracha', cil(.4, .3, (1, .4, 1), eixo='x'))
    exporta('nome.glb')

Compile com: python ferramentas/modelagem/modelo.py compila <nome>. Unidades em metros, y para cima, frente em +z.
Cada nome de peça vira um nó separado, que o filme pode mover: M.nos.roda_1.rotation.x = t."""
import io, json, math, struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import ConvexHull
OUT = Path(__file__).resolve().parents[2] / 'modelos'

# ---------- materiais: cor, metal, aspereza, textura ----------
MATS = {
    'branco': ('#d9d7d0', 0, .6, 'liso'), 'cinza': ('#8d9296', 0, .7, 'liso'), 'preto': ('#1c1e20', 0, .7, 'liso'), 'vermelho': ('#b03a2a', 0, .55, 'tinta'), 'amarelo': ('#e0a526', .05, .5, 'tinta'), 'azul': ('#2f5d8a', .05, .55, 'tinta'), 'verde': ('#4f7a45', 0, .7, 'tinta'),
    'aco': ('#a9b1b9', .8, .34, 'metal'), 'ferro': ('#59626c', .75, .42, 'metal'), 'latao': ('#d6a84a', .85, .3, 'metal'), 'concreto': ('#a39b8c', 0, .9, 'tinta'), 'tijolo': ('#a95a37', 0, .85, 'tinta'), 'madeira': ('#7a5b38', 0, .85, 'tinta'),
    'borracha': ('#23262a', 0, .9, 'liso'), 'vidro': ('#2a5a78', .4, .12, None), 'pele': ('#b57f5e', 0, .6, None), 'tecido': ('#5d6470', 0, .92, 'liso'), 'corte': ('#c23a22', 0, .62, 'liso'),
}

# ---------- primitivas: (V, F) ----------
def tr(m, t=(0, 0, 0), rx=0, ry=0, rz=0):
    v, f = m
    for ax, a in (('x', rx), ('y', ry), ('z', rz)):
        if a:
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            R = {'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax]
            v = v @ np.array(R).T
    return v + np.array(t, float), f

def junta(ms):
    vs, fs, o = [], [], 0
    for v, f in ms:
        vs.append(v); fs.append(f + o); o += len(v)
    return np.vstack(vs), np.vstack(fs)

def espelha(m):
    v, f = m
    return v * np.array([-1, 1, 1]), f[:, ::-1]

_TOPO = {}
def topo_fixa(ch, p):
    """mesma ordem de vértices => mesma topologia: calcula o casco uma única vez"""
    if ch not in _TOPO: _TOPO[ch] = casco_convexo(p)[1]
    return np.asarray(p, float), _TOPO[ch]

def casco_convexo(p):
    p = np.asarray(p, float); h = ConvexHull(p); f = h.simplices.copy(); c = p.mean(0)
    n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    inv = (n * (p[f].mean(1) - c)).sum(1) < 0
    f[inv] = f[inv][:, ::-1]
    return p, f

def caixa(sx, sy, sz, t=(0, 0, 0), b=.012, **k):
    b = min(b, sx * .3, sy * .3, sz * .3); h = np.array([sx, sy, sz]) / 2; p = []
    for i in range(8):
        s = np.array([1 if i & 1 else -1, 1 if i & 2 else -1, 1 if i & 4 else -1])
        for a in range(3):
            q = h - b; q = q.copy(); q[a] = h[a]; p.append(s * q)
    return tr(topo_fixa('caixa', p), t, **k)

def torno(perfil, n=36, a0=0, a1=360, eixo='z'):
    """perfil [(r, z)] fechado ou aberto; a em graus. Fora = lado direito do percurso."""
    fech = a1 - a0 >= 360; m = n if fech else n + 1
    a = np.radians(np.linspace(a0, a1, n + 1)[:m]); P = np.array(perfil, float); k = len(P)
    v = np.stack([np.outer(np.cos(a), P[:, 0]), np.outer(np.sin(a), P[:, 0]), np.tile(P[:, 1], (m, 1))], -1).reshape(-1, 3)
    f = []
    for i in range(n):
        j = (i + 1) % m
        for q in range(k - 1):
            A, B, C, D = i * k + q, j * k + q, j * k + q + 1, i * k + q + 1
            if P[q, 0] > 1e-6: f.append((A, B, C))
            if P[q + 1, 0] > 1e-6: f.append((A, C, D))
    f = np.array(f)
    if eixo == 'y': v = v[:, [1, 2, 0]]
    if eixo == 'x': v = v[:, [2, 0, 1]]
    return v, f

def cil(r, h, t=(0, 0, 0), n=28, eixo='y', b=.008, r2=None):
    r2 = r if r2 is None else r2; b = min(b, r * .3, h * .3)
    return tr(torno([(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)], n, eixo=eixo), t)

def tubo(re, ri, h, t=(0, 0, 0), n=32, eixo='y', a0=0, a1=360):
    m = torno([(ri, -h / 2), (re, -h / 2), (re, h / 2), (ri, h / 2), (ri, -h / 2)], n, a0, a1, eixo)
    if a1 - a0 < 360:
        k = 5; v, f = m; L = n * k
        f = np.vstack([f, [(0, 1, 2), (0, 2, 3), (L, L + 2, L + 1), (L, L + 3, L + 2)]]); m = (v, f)
    return tr(m, t)

def quad(a, b, c, d):
    return np.array([a, b, c, d], float), np.array([(0, 1, 2), (0, 2, 3)])
def capsula(a, b, r0, r1, n=16):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; q = np.linspace(-90, 0, 6); w = np.linspace(0, 90, 6)
    v, f = torno([(r0 * math.cos(math.radians(x)), r0 * math.sin(math.radians(x))) for x in q] + [(r1 * math.cos(math.radians(x)), L + r1 * math.sin(math.radians(x))) for x in w], n)
    u = np.cross([0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0], d); u /= np.linalg.norm(u); return v @ np.array([u, np.cross(d, u), d]) + a, f
def esfera(c, r, esc=(1, 1, 1)):
    v, f = torno([(r * math.cos(math.radians(x)), r * math.sin(math.radians(x))) for x in np.linspace(-90, 90, 13)], 22, eixo='y'); return v * np.array(esc) + np.array(c), f

NOS = {}
def add(no, mat, *ms):
    """põe formas numa peça; quem não está em MATS para aqui, e não no meio da gravação"""
    if mat not in MATS: raise SystemExit(f'material {mat} não existe. Use: {", ".join(MATS)}')
    NOS.setdefault(no, {}).setdefault(mat, []).extend(ms)

# =============== texturas ===============
def fbm(n, o, s):
    r = np.random.default_rng(s); a = np.zeros((n, n))
    for sig, w in o: x = gaussian_filter(r.standard_normal((n, n)), sig, mode='wrap'); a += w * x / x.std()
    return a / a.std()
def png(a, q=None):
    b = io.BytesIO(); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im.save(b, 'JPEG', quality=q or 90); return b.getvalue()
def normal(h, f):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * f; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * f
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * 127.5 + 127.5
N = 512; TEX = {}
b1, b2 = fbm(N, [(40, 1), (14, .6)], 1), fbm(N, [(3, 1), (1, .5)], 2); esc = fbm(N, [(2.2, 1), (7, .8)], 3); lasca = np.clip((esc - 2.75) * 3, 0, 1)
r_ = np.random.default_rng(5).standard_normal((N, N)); esco = gaussian_filter(r_, (22, 1.4), mode='wrap'); esco /= esco.std()
v = 222 + b1 * 9 + b2 * 4 + np.minimum(esco, 0) * 6; po = np.clip(b1 - .6, 0, 1)[..., None]
alb = np.stack([v] * 3, -1); alb = alb * (1 - po * .18) + np.array([225, 200, 160]) * po * .18; alb = alb * (1 - lasca[..., None]) + np.array([120, 112, 100]) * lasca[..., None]
liso = 226 + b1 * 6 + b2 * 5; TEX['liso'] = (png(np.stack([liso] * 3, -1)), png(normal(b2 * .16, .30)), png(np.stack([np.full((N, N), 255), 218 + b1 * 12, np.full((N, N), 200)], -1)))
TEX['tinta'] = (png(alb), png(normal(b2 * .22 - lasca * 1.2, .30)), png(np.stack([np.full((N, N), 255), 205 + b1 * 18 - lasca * 70, 200 + lasca * 55], -1)))
ris = gaussian_filter(np.random.default_rng(9).standard_normal((N, N)), (.6, 26), mode='wrap'); ris /= ris.std(); v = 214 + ris * 9 + b1 * 12 - np.clip(esc - 1, 0, 2) * 34
TEX['metal'] = (png(np.stack([v, v * .985, v * .96], -1)), png(normal(ris * .22 + b2 * .12, .35)), png(np.stack([np.full((N, N), 255), 190 + b1 * 26 + ris * 10, np.full((N, N), 235)], -1)))

# =============== malha final ===============
def refina(v, f, mx=.22):
    for _ in range(5):
        e = np.stack([np.linalg.norm(v[f[:, i]] - v[f[:, (i + 1) % 3]], axis=1) for i in range(3)], 1); g = e.max(1) > mx
        if not g.any(): break
        k = e[g].argmax(1); fg = f[g]; idx = np.arange(len(fg)); a, b, c = fg[idx, k], fg[idx, (k + 1) % 3], fg[idx, (k + 2) % 3]
        m = np.arange(len(fg)) + len(v); v = np.vstack([v, (v[a] + v[b]) / 2]); f = np.vstack([f[~g], np.c_[a, m, c], np.c_[m, b, c]])
    return v, f
_H = np.random.default_rng(99).integers(1, 2**61, 16) | 1
def unicos(Q):
    """linhas únicas via hash inteiro (muito mais rápido que unique axis=0)"""
    q = np.round(Q * 1e5).astype(np.int64).astype(np.uint64); h = (q * _H[:Q.shape[1]].astype(np.uint64)).sum(1); _, i, inv = np.unique(h, return_index=True, return_inverse=True); return i, inv.ravel()
def cantos(v, f, ang=38):
    t = v[f]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); A = np.linalg.norm(n, axis=1); ok = A > 1e-10; t, n, A = t[ok], n[ok], A[ok]; u = n / A[:, None]
    P = t.reshape(-1, 3); inv = unicos(np.round(P, 5))[1]; o = np.argsort(inv, kind='stable'); fi = np.repeat(np.arange(len(t)), 3)
    out = np.zeros_like(P); ini = np.r_[0, np.flatnonzero(np.diff(inv[o])) + 1]; tam = np.diff(np.r_[ini, len(o)]); lim = math.cos(math.radians(ang))
    for k in np.unique(tam):   # todos os vértices de mesma valência de uma vez
        for lote in np.array_split(ini[tam == k], max(1, int((tam == k).sum() * k * k // 2000000))):
            c = o[lote[:, None] + np.arange(k)]; U = u[fi[c]]; W = (U @ U.transpose(0, 2, 1) > lim); out[c] = W @ n[fi[c]]
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-12
    return P, out, np.repeat(u, 3, 0)
lin = lambda h: [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 3294.6 for i in (1, 3, 5)]

class GLB:
    def __init__(s): s.bin = bytearray(); s.j = dict(asset={'version': '2.0'}, scene=0, scenes=[{'nodes': []}], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], images=[], textures=[], samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}])
    def bv(s, b, **k):
        while len(s.bin) % 4: s.bin.append(0)
        s.j['bufferViews'].append(dict(buffer=0, byteOffset=len(s.bin), byteLength=len(b), **k)); s.bin += b; return len(s.j['bufferViews']) - 1
    def tex(s, b): s.j['images'].append(dict(bufferView=s.bv(b), mimeType='image/jpeg')); s.j['textures'].append(dict(source=len(s.j['images']) - 1, sampler=0)); return len(s.j['textures']) - 1
    def acc(s, a, t, ct=5126, **k):
        a = np.ascontiguousarray(a); d = dict(bufferView=s.bv(a.tobytes()), componentType=ct, count=len(a), type=t, **k)
        if t == 'VEC3' and k.pop('mm', 0) is None: pass
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def salva(s, p):
        while len(s.bin) % 4: s.bin.append(0)
        s.j['buffers'] = [{'byteLength': len(s.bin)}]; js = json.dumps(s.j).encode(); js += b' ' * (-len(js) % 4)
        p.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(s.bin)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(s.bin), b'BIN\0') + s.bin); print(p.name, p.stat().st_size // 1024, 'KB')

def exporta(arq):
    """grava tudo o que foi adicionado com add() em modelos/<arq>, um nó por nome"""
    nos = NOS
    g = GLB(); tx = {k: [g.tex(b) for b in v] for k, v in TEX.items()}; mi = {}
    for k, (c, me, ro, t) in MATS.items():
        m = dict(name=k, pbrMetallicRoughness=dict(baseColorFactor=lin(c) + [1], metallicFactor=me, roughnessFactor=ro))
        if t: m['pbrMetallicRoughness'].update(baseColorTexture={'index': tx[t][0]}, metallicRoughnessTexture={'index': tx[t][2]}); m['normalTexture'] = {'index': tx[t][1], 'scale': .8}
        mi[k] = len(g.j['materials']); g.j['materials'].append(m)
    D = {}
    for no, d in nos.items():
        for m, l in d.items(): D[no, m] = cantos(*refina(*junta(l)))
    tris = 0
    for no, d in nos.items():
        prims = []; Ps = np.vstack([D[no, m][0] for m in d]); ce = (Ps.min(0) + Ps.max(0)) / 2
        for m in d:
            P, Nn, U = D[no, m]; tris += len(P) // 3
            ax = np.abs(U).argmax(1); esc_ = .9 if MATS[m][3] != 'metal' else 1.6; uv = np.where((ax == 0)[:, None], P[:, [2, 1]], np.where((ax == 1)[:, None], P[:, [0, 2]], P[:, [0, 1]])) * esc_
            Q = np.hstack([P - ce, Nn, uv]).astype('f4'); iu, inv = unicos(np.round(Q.astype(float), 4)); u = Q[iu]
            at = dict(POSITION=g.acc(u[:, :3], 'VEC3', min=u[:, :3].min(0).tolist(), max=u[:, :3].max(0).tolist()), NORMAL=g.acc(u[:, 3:6], 'VEC3'), TEXCOORD_0=g.acc(u[:, 6:8], 'VEC2'))
            prims.append(dict(attributes=at, indices=g.acc(inv.ravel().astype('u4'), 'SCALAR', 5125), material=mi[m]))
        g.j['meshes'].append(dict(primitives=prims)); g.j['nodes'].append(dict(name=no, mesh=len(g.j['meshes']) - 1, translation=[float(ce[0]), float(ce[1]), float(ce[2])])); g.j['scenes'][0]['nodes'].append(len(g.j['nodes']) - 1)
    g.salva(OUT / arq); print(tris, 'triângulos,', len(nos), 'peças')
