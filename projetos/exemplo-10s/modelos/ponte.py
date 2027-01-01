"""Ponte de arco de pedra do vídeo de exemplo. Para gerar de novo: python projetos/exemplo-10s/modelos/ponte.py
Cada pedra é uma peça com nome próprio: o filme move uma por uma. A pedra-chave é a pedra_06, no meio do arco."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'ferramentas/modelagem'))
import malha
from malha import *
malha.refina.__defaults__ = (3.,)   # pedras são planas: não precisam de triângulos extras, e o arquivo fica pequeno
MATS.update(pedra_a=('#b9a98c', 0, .92, 'tinta'), pedra_b=('#a89a80', 0, .94, 'tinta'), pedra_c=('#c4b69b', 0, .9, 'tinta'), chave=('#cf9a4a', 0, .85, 'tinta'), junta=('#6f675a', 0, .98, 'tinta'))
R0, R1, PROF, N, Y0 = 2.0, 2.62, 2.2, 13, 1.3   # raio de dentro, raio de fora, profundidade, pedras, altura de onde o arco nasce
rng = np.random.default_rng(7); cor = lambda i: ('pedra_a', 'pedra_b', 'pedra_c')[i % 3]
def cunha(a0, a1, r0, r1, z, b=.022):
    """pedra em forma de cunha, com as quinas quebradas"""
    p = []
    for a, sa in ((a0, 1), (a1, -1)):
        for r, sr in ((r0, 1), (r1, -1)):
            for zz, sz in ((-z / 2, 1), (z / 2, -1)):
                for da, dr, dz in ((0, b, b), (b, 0, b), (b, b, 0)):
                    ang, rr = a + sa * da / r, r + sr * dr; p.append((-math.cos(ang) * rr, math.sin(ang) * rr + Y0, zz + sz * dz))
    return casco_convexo(p)
for i in range(N):
    f = .0035; a0, a1 = math.pi * i / N + f, math.pi * (i + 1) / N - f
    add(f'pedra_{i:02d}', 'chave' if i == N // 2 else cor(i * 2 + 1), cunha(a0, a1, R0, R1 + (.16 if i == N // 2 else 0), PROF + (.12 if i == N // 2 else rng.uniform(-.03, .03))))
# pilares: fiadas de blocos nas duas margens
for lado in (-1, 1):
    k = 0
    for f in range(4):
        z = -PROF / 2 - .1
        while z < PROF / 2 + .1 - .05:
            l = min(rng.uniform(.55, .85), PROF / 2 + .1 - z)
            if PROF / 2 + .1 - z - l < .3: l = PROF / 2 + .1 - z
            add(f'pilar_{"e" if lado < 0 else "d"}', cor(k + f), caixa(.98 + rng.uniform(-.03, .03), .315, l - .014, (lado * 2.4, .165 + f * .325, z + l / 2), b=.025)); z += l; k += 1
# muros laterais e piso: enchem o vão entre o arco e o caminho
TOPO = Y0 + R1 + .22
for lado in (-1, 1):
    for f in range(-4, 9):
        y = Y0 + .16 + f * .315; h = .3
        if y + h / 2 > TOPO: break
        dentro = 2.93 if f < 0 else math.sqrt(max(0, (R1 + .03) ** 2 - (max(0, y - Y0 - h / 2)) ** 2)); x = dentro; k = 0
        while x < 4.6:
            l = min(rng.uniform(.6, .95), 4.6 - x)
            if 4.6 - x - l < .3: l = 4.6 - x
            for z in (-1, 1): add('muro', cor(k + f + (z > 0)), caixa(l - .014, h, .32, (lado * (x + l / 2), y, z * (PROF / 2 - .17)), b=.022))
            x += l; k += 1
    # miolo: fecha o vão entre as pedras do muro e a curva do arco
    for j in range(40):
        x = 4.55 * (j + .5) / 40; base = Y0 + math.sqrt(R1 ** 2 - x ** 2) - .02 if x < R1 else (0 if x > 2.93 else Y0)
        if TOPO - base > .02: add('muro', 'pedra_b', caixa(4.55 / 40, TOPO - base, PROF - .1, (lado * x, (TOPO + base) / 2, 0), b=.001))
for i in range(12):
    x = -4.6 + 9.2 / 12 * (i + .5); add('piso', cor(i * 2), caixa(9.2 / 12 - .016, .2, PROF + .2, (x, TOPO + .12, 0), b=.03))
    for z in (-1, 1): add('piso', cor(i + (z > 0)), caixa(9.2 / 12 - .02, .34, .24, (x, TOPO + .38, z * (PROF / 2 - .02)), b=.035))
# molde de madeira: segura as pedras até o arco fechar
for z in (-.75, 0, .75):
    for i in range(12):
        a = math.pi * (i + .5) / 12; add('molde', 'madeira', caixa(.5, .2, .1, (-math.cos(a) * 1.78, math.sin(a) * 1.78 + Y0, z), rz=90 - math.degrees(a)))
    add('molde', 'madeira', caixa(3.7, .16, .12, (0, Y0 + .02, z)), caixa(.14, 1.78, .1, (0, Y0 + .9, z)))
    for s in (-1, 1): add('molde', 'madeira', caixa(.12, 1.9, .09, (s * .62, Y0 + .72, z), rz=s * 42), caixa(.14, Y0, .14, (s * 1.62, Y0 / 2, z)))
for i in range(26):
    a = math.pi * (i + .5) / 26; add('molde', 'madeira', caixa(.21, .05, 1.95, (-math.cos(a) * 1.945, math.sin(a) * 1.945 + Y0, 0), rz=90 - math.degrees(a)))
# carroça com carga de pedra
add('carroca', 'madeira', caixa(1.9, .1, 1.0, (0, .55, 0)), *[caixa(1.9, .16, .05, (0, .7 + j * .18, s * .5)) for j in range(2) for s in (-1, 1)], *[caixa(.05, .34, 1.0, (s * .95, .78, 0)) for s in (-1, 1)], *[caixa(.07, .5, .07, (x, .75, s * .54)) for x in (-.6, .6) for s in (-1, 1)])
add('carroca', 'ferro', *[cil(.035, 1.3, (x, .36, 0), eixo='z') for x in (-.6, .6)])
for k in range(11): add('carroca', cor(k), tr(caixa(rng.uniform(.3, .45), rng.uniform(.25, .36), rng.uniform(.3, .4), b=.05), (-.7 + (k % 4) * .46, .78 + (k // 4) * .25, -.24 + (k // 2 % 2) * .46), ry=rng.uniform(-30, 30), rz=rng.uniform(-12, 12)))
for x, n in ((-.6, 'a'), (.6, 'b')):
    for s in (-1, 1):
        no = f'roda_{n}{"e" if s < 0 else "d"}'; c = (x, .36, s * .63)
        add(no, 'ferro', tubo(.36, .335, .07, c, eixo='z')); add(no, 'madeira', tubo(.335, .27, .06, c, eixo='z'), cil(.07, .11, c, eixo='z'), *[caixa(.05, .56, .035, c, rz=q) for q in (0, 45, 90, 135)])
exporta('../projetos/exemplo-10s/modelos/ponte.glb')
