#!/usr/bin/env python3
"""python ferramentas/modelagem/relevo.py <bioma|rocha|terra|tudo> : mapas de 1200 m que se repetem sem emenda.
Cada bioma gera <bioma>_alt.bin (384², float32, metros), <bioma>_cor.jpg e <bioma>_normal.jpg (2048²). Quem desenha é motor/relevo.js.
Bioma novo = uma linha em BIOMAS (formato, cores) + as cores de planta em motor/climas.js."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
O = Path(__file__).resolve().parents[2] / 'mapas'; O.mkdir(exist_ok=True); L, N, B = 1200., 2048, 384
# alto: altura dos morros (m) · liso: cristas mais macias · duna: altura das dunas (m) · mato/pedra: quanto cobre · neve: 0..1
BIOMAS = {
    'semiarido': dict(sem=0, alto=74, liso=3, duna=0, solo=(.56, .43, .28), verde=(.27, .29, .13), rocha=(.47, .41, .35), moita=(.10, .13, .055), mato=0, pedra=.42, neve=0),
    'deserto': dict(sem=100, alto=16, liso=9, duna=15, solo=(.74, .53, .32), verde=(.60, .42, .25), rocha=(.55, .37, .24), moita=(.33, .29, .16), mato=-.55, pedra=.95, neve=0),
    'verde': dict(sem=200, alto=44, liso=8, duna=0, solo=(.36, .31, .17), verde=(.17, .25, .075), rocha=(.36, .35, .31), moita=(.06, .11, .035), mato=.75, pedra=.62, neve=0),
    'neve': dict(sem=300, alto=96, liso=2, duna=0, solo=(.34, .31, .28), verde=(.25, .26, .20), rocha=(.27, .28, .30), moita=(.10, .12, .09), mato=-.2, pedra=.60, neve=1)}
K = np.hypot(*np.meshgrid(np.fft.rfftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N)))
def ru(p, s):                                              # ruído isotrópico periódico, ~p ondas por bloco, 0..1 (média .5)
    n = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(s).standard_normal((N, N)).astype('f4')) * np.exp(-((K - p) / (.42 * p)) ** 2) * (K > 0), (N, N)); return np.clip(.5 + n / n.std() * .19, 0, 1)
borra = lambda q, s: gaussian_filter(q, s, mode='wrap')
def dx(q): return (np.roll(q, -1, 1) - np.roll(q, 1, 1)) / (2 * L / N)
def dy(q): return (np.roll(q, -1, 0) - np.roll(q, 1, 0)) / (2 * L / N)
def salva(a, nome, q): Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).save(O / nome, quality=q)
def normal(H, forca, nome, larga=5):
    bx, by = dx(H - borra(H, larga)), dy(H - borra(H, larga)); nn = np.stack([-bx * forca, by * forca, np.ones_like(bx)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); salva(nn * .5 + .5, nome, 92)
def gera(nome):
    b = BIOMAS[nome]; s = b['sem']; R = np.random.default_rng(7 + s); u = np.arange(N) / N; X, Y = np.meshgrid(u, u)
    base = .65 * ru(2.6, 5 + s) + .35 * ru(5, 6 + s); h = np.zeros((N, N)); a, peso = 1., np.ones((N, N))
    for k, p in enumerate((4, 8, 17, 36, 76, 160)): r = 1 - np.abs(2 * ru(p, 10 + k + s) - 1); r = r ** 1.7; h += a * r * peso; peso = np.clip(r * 1.6, 0, 1); a *= .46
    h = h / h.max(); m = np.clip((base - .40) / .30, 0, 1); m = m * m * (3 - 2 * m); H = 8 * base + b['alto'] * m * (.35 + .65 * h) + (3.0 * h if not b['duna'] else 0)
    if b['duna']:                                          # duna: subida longa contra o vento, descida curta
        def onda(fx, fy, torce, sd): f = (fx * X + fy * Y + torce * (ru(3, sd) - .5) + .35 * (ru(9, sd + 1) - .5)) % 1; return np.where(f < .72, (1 - np.cos(np.pi * f / .72)) / 2, (1 + np.cos(np.pi * (f - .72) / .28)) / 2)
        H = borra(H, 10) + (1 - .7 * m) * (b['duna'] * onda(6, 2, 2.6, 41 + s) * (.35 + .9 * ru(4, 43 + s)) + 2.2 * onda(23, 9, 3.2, 45 + s))
    for _ in range(3): H = .6 * H + .4 * np.minimum(H, borra(H, b['liso']) + .4)                      # amacia cristas
    H -= H.min(); ix = (np.arange(B) * N / B).astype(int); borra(H, 2.2)[np.ix_(ix, ix)].astype('<f4').tofile(O / f'{nome}_alt.bin')
    inc = np.hypot(dx(H), dy(H)); normal(H, 1.4, f'{nome}_normal.jpg'); f = .5 * ru(97, 30 + s) + .3 * ru(211, 31 + s) + .2 * ru(499, 32 + s); g2 = .6 * ru(9, 33 + s) + .4 * ru(23, 34 + s); F = f[..., None]
    pedra = np.clip((inc - b['pedra']) * 2.6 + (f - .5) * 1.2, 0, 1)[..., None]; vale = np.clip((borra(H, 14) - H) / 3 + .25 - inc * .5, 0, 1); mato = np.clip((g2 - .47 + b['mato'] * .5) * 5 + (f - .5) * 3 + vale * .9 - inc * .9, 0, 1)[..., None]; ce = np.clip(.5 + (H - borra(H, 10)) * .09, .25, 1)[..., None]
    c = np.array(b['solo']) * (.72 + .55 * F); c = c * (1 - mato) + np.array(b['verde']) * (.6 + .8 * F) * mato * (.8 + .4 * ru(31, 35 + s)[..., None]); c = c * (1 - pedra) + np.array(b['rocha']) * (.55 + .9 * F) * pedra; c *= .55 + .7 * ce
    if b['neve']: nv = np.clip((.80 - inc) * 4 + (f - .5) * 1.1 + (borra(H, 6) - H) * .35, 0, 1)[..., None] ** .6; c = c * (1 - nv) + np.array([.80, .84, .90]) * (.93 + .07 * F) * (.84 + .16 * ce) * nv
    dens = {'verde': .9965, 'deserto': .99985}.get(nome, .9988); pt = (R.random((N, N)) > dens) & ((mato[..., 0] > .3) | (nome == 'deserto')) & (inc < .5); bush = borra(pt.astype(float), 1.3); bush = np.clip(bush / bush.max() * 2.2, 0, 1)[..., None]; c = c * (1 - bush) + np.array(b['moita']) * bush
    salva(np.clip(c, 0, 1) ** (1 / 1.25), f'{nome}_cor.jpg', 90); print(f'{nome}: até {H.max():.0f} m, média {H.mean():.0f} m, inclinação média {inc.mean():.2f}')
def rocha():                                               # paredão: camadas deitadas, rachaduras em pé; cinza, quem dá a cor é o bioma
    global K
    M = 1024; kx, ky = np.meshgrid(np.fft.rfftfreq(M, 1 / M), np.fft.fftfreq(M, 1 / M)); rr = lambda px, py, s: (lambda n: np.clip(.5 + n / n.std() * .2, 0, 1))(np.fft.irfft2(np.fft.rfft2(np.random.default_rng(s).standard_normal((M, M))) * np.exp(-(kx / px) ** 2 - ((np.abs(ky) - py) / (.5 * py)) ** 2), (M, M)))
    racha = lambda p, s: 1 - np.abs(2 * rr(p, p * .5, s) - 1) ** .5; h = .34 * rr(3, 9, 1) + .22 * rr(8, 28, 2) + .24 * rr(22, 20, 3) + .20 * rr(90, 80, 4) - .22 * racha(14, 5) ** 3 - .12 * racha(40, 6) ** 3
    h = (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)); sulco = np.clip(.5 + (h - borra(h, 8)) * 1.4, 0, 1); salva(np.repeat((.25 + .35 * h + .35 * sulco)[..., None], 3, 2), 'rocha.jpg', 90); print('rocha ok')
def terra():                                               # chão de perto: grão fino e torrões; o bioma dá o tom
    f = .30 * ru(6, 71) + .30 * ru(24, 72) + .25 * ru(90, 73) + .15 * ru(300, 74); f = (f - f.mean()) / f.std(); m = lambda q: q.reshape(N // 2, 2, N // 2, 2, -1).mean((1, 3)).squeeze(); f = m(f)
    salva(np.array([.49, .424, .328]) + f[..., None] * np.array([.072, .066, .061]), 'terra_cor.jpg', 90); gx, gy = (np.roll(f, -1, 1) - np.roll(f, 1, 1)) * .16, (np.roll(f, -1, 0) - np.roll(f, 1, 0)) * .16
    n = np.stack([-gx, gy, np.ones_like(f)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); salva(n * .5 + .5, 'terra_normal.jpg', 92)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); q = sys.argv[1] if len(sys.argv) > 1 else ''
    if q not in (*BIOMAS, 'rocha', 'terra', 'tudo'): sys.exit(__doc__ + '\nBiomas: ' + ', '.join(BIOMAS))
    for n in (BIOMAS if q == 'tudo' else [q] if q in BIOMAS else []): gera(n)
    if q != 'terra' and (q in ('rocha', 'tudo') or not (O / 'rocha.jpg').exists()): rocha()
    if q in ('terra', 'tudo') or not (O / 'terra_normal.jpg').exists(): terra()
    print('pronto: ' + q)
