"""Troque tudo aqui pelo seu filme. Exemplo completo: projetos/exemplo-ponte/filme.py. Regras: AGENTE.md"""
from reelumen import *

def criar(F):
    F.monta_planos([  # um plano por frase da narração
        dict(pos=[(3, -6, 1.8), (2, -6.5, 2.2)], olha=(0, 0, .8), fov=38, abertura=.02) for _ in F.T.F
    ])
    F.ceu('tarde', sol=(-50, 30))
    F.terreno(lambda x, y: 0, 'grama', 'terra')
    F.espalha('grama', F.sorteia(2500, 1.5, 14))
    caixa = F.caixa('caixa', (1.2, 1.2, 1.2), 'madeira', chanfro=.03)

    def atualiza(t):
        caixa.location.z = .6 + (1 - passo(t, .3, .9, cai)) * 2
    F.atualiza = atualiza
    F.som('impacto', .9, .7)
