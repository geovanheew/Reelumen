"""Ponte de arco de pedra sem cimento, em três cenas. Serve de exemplo de como um filme é escrito."""
from reelumen import *
N, MEIO, Y0 = 13, 6, 1.3   # 13 pedras; a do meio é a pedra-chave; o arco nasce a 1,3 m
TOPO = 4.26

def criar(F):
    T = F.T
    # instantes-chave tirados da voz: imagem, texto e som leem o mesmo K
    K_monta, K_cunha, K_chave, K_solta = T.frase(2)['inicio'] - .08, T.palavra('cunha'), T.palavra('fecha') + .25, T.palavra('segura') - .1
    F.monta_planos([
        dict(pos=[(7.6, -11.4, 1.5), (4.6, -12.6, 1.9)], olha=[(.3, 0, 2.7), (-.2, 0, 2.7)], fov=42, abertura=.03),
        dict(pos=[(-4.4, -12.6, 3.0), (-1.6, -13.4, 3.7)], olha=[(0, 0, 2.2), (0, 0, 2.4)], fov=41, abertura=.03),
        dict(pos=[(2.4, -10.8, 5.6), (4.6, -12.6, 2.7)], olha=[(0, 0, 3.0), (0, 0, 2.3)], fov=41, abertura=.03),
    ])
    # ---------- lugar: rio entre duas margens, fim de tarde ----------
    F.ceu('entardecer', sol=(-42, 24))
    def onda(x, y): return math.sin(x * .31 + 1.3) * math.cos(y * .27) * .5 + math.sin(x * .9 - y * .7) * .12
    def alt(x, y):
        m = suave((abs(x + math.sin(y * .22) * .35 * suave((abs(y) - 2) / 4)) - 1.7) / 1.5); d = math.hypot(x, y); longe = suave((d - 9) / 26)
        return mix(-.75, .02 + onda(x, y) * (.12 + longe) + longe * longe * 5 * suave((abs(x) - 9) / 20) + suave((d - 45) / 80) * 9 * (.6 + .4 * math.sin(x * .05 + y * .03)), m)
    F.terreno(alt, 'floresta', 'pedregulho', lambda x, y, z: suave((.12 - z) / .35) + .9 * suave((1.35 - abs(y)) / .5) * suave((abs(x) - 4) / 1), tam=320, tinta='#66793c')
    F.agua((9, 200), z=-.22, cor_='#6f9a8c', onda=.4)
    for s in (-1, 1): F.caixa(f'sapata{s}', (1.5, 2.9, 1.3), F.mat('pedra', tinta='#8f8570'), pos=(s * 2.42, 0, -.6), chanfro=.05)
    livre = lambda x, y: abs(x) > 2.9 and not (abs(y) < 1.6 and abs(x) < 17) and not (y < -7.5 and abs(x) < 8)
    F.espalha('grama', F.sorteia(26000, 2.4, 14, (1.1, 2.3), alt, livre, semente=4))
    F.espalha('grama', F.sorteia(22000, 14, 50, (2.2, 4.6), alt, livre, semente=5))
    F.espalha('moita', F.sorteia(260, 5, 26, (1.2, 2.6), alt, lambda x, y: livre(x, y) and y > -5 and abs(x) > 5, semente=6))
    F.espalha('pedras', F.sorteia(60, 2.2, 15, (.35, .9), alt, lambda x, y: 1.7 < abs(x) < 3.4 and abs(y) > 2, semente=7))
    F.espalha('arvore', F.sorteia(34, 20, 75, (.8, 1.5), alt, lambda x, y: abs(x) > 6 and y > 3, semente=9))

    # ---------- ponte, molde e carroça: modelo pronto, com materiais novos ----------
    tintas = dict(pedra_a='#b9a98c', pedra_b='#9d917a', pedra_c='#c9bca2'); M = F.modelo('ponte.glb', veste={**{k: F.mat('pedra', tinta=v) for k, v in tintas.items()}, 'chave': F.mat('pedra', tinta='#d8923a'), 'madeira': F.mat('tabuas', tam=1.1), 'ferro': 'ferro'})
    pedras = [M[f'pedra_{i:02d}'] for i in range(N)]; rodas = [M[n] for n in M if n.startswith('roda_')]; rampas = []
    for s in (-1, 1): rampas.append(F.extruda(f'rampa{s}', [(s * 4.58, -.6), (s * 4.58, TOPO), (s * 6, TOPO - .12), (s * 17, -.6)], 2.5, F.mat('terra', tam=2), chanfro=.12))
    F.fumaca((0, -.5, Y0 + 2.55), K_chave, dura=1.6, tam=3, denso=8, sobe=.3, achata=.5, tinta='#d8cbb2', semente=2)
    F.faiscas((0, -1.2, Y0 + 2.4), K_chave, n=70, forca=3.4, dura=.9, tinta='#b5a486', brilho=0, raio=.02, dire=(0, -.4, .7), semente=3)  # lascas de pedra

    def atualiza(t):  # só depende de t; tudo volta sozinho para o lugar de origem antes de cada quadro
        n, u = F.plano(t); pronta = n == 0
        F.mostra([M['muro'], M['piso'], M['carroca'], *rodas, *rampas], pronta); F.mostra(M['molde'], not pronta)
        if pronta:  # a carroça já está passando no primeiro quadro
            x = mix(2.6, -1.5, u)
            for o in (M['carroca'], *rodas): o.location.x += x; o.location.z += TOPO
            for o in rodas: o.rotation_euler.y += x / .36
        fim = F.planos[1].z - .35  # as pedras descem dos dois lados, de baixo para cima; a do meio espera a vez
        for i, o in enumerate(pedras):
            a = K_chave - .45 if i == MEIO else K_monta - .25 + min(i, N - 1 - i) / 6 * (fim - K_monta); q = 1 if pronta else passo(t, a, a + .45, cai); ang = math.pi * (i + .5) / N; F.mostra(o, pronta or t >= a)
            if i == MEIO: o.location.z += (1 - q) * 2.6
            else: o.location.x -= math.cos(ang) * (1 - q) * 1.5; o.location.z += (.35 + math.sin(ang)) * (1 - q) * 1.5
        M['molde'].location.z -= 1.75 * passo(t, K_solta, K_solta + 1.1)  # o molde desce e o arco fica
    F.atualiza = atualiza
    a = math.pi * 2.5 / N; F.rotulo('CUNHA', 'mais larga em cima', (-math.cos(a) * 2.35, -1.12, Y0 + math.sin(a) * 2.35), K_cunha, F.planos[1].z - .1, 1, .2)
    F.rotulo('PEDRA-CHAVE', 'fecha o arco', (0, -1.16, Y0 + 2.55), K_chave + .1, F.planos[2].z - .15, 1, .2)
    F.som('impacto', K_chave, .8)
