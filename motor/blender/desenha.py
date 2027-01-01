"""Motor Blender: desenha projetos/<nome>/filme.py com ray tracing (Cycles). Quem chama é reelumen.mjs; aqui só se faz a imagem.
  python motor/blender/desenha.py <projeto> filme --larg 1080 [--rapido]   -> trabalho/mudo-<L>x<A>[-rapido].mp4 e trabalho/sons.json
  ... quadros [--ts 1.2,8.6]   -> trabalho/quadros/*.jpg, uma foto por plano
  ... ensaio  [--ts 1.2,8.6]   -> trabalho/quadros/*.jpg pequenas, feitas neste PC, sem gastar Colab
  ... textos  --larg 1080      -> refaz legenda e rótulos do último desenho, sem ligar o Colab
  ... blend                    -> saida/filme.blend, para abrir no Blender
--onde colab (padrão) ou pc. --motor cycles (ray tracing) ou eevee (mais rápido, sem ray tracing)
Voz, som, teste e vídeo final são os mesmos do Three.js. Guia: guias/BLENDER.md"""
import argparse, json, os, shutil, subprocess, sys, time
from pathlib import Path
M = Path(__file__).resolve().parent; R = M.parents[1]; sys.path.insert(0, str(M)); sys.stdout.reconfigure(encoding='utf8', line_buffering=True)
# fator multiplica as amostras que o filme pede; volume = (passo, máximo de passos) da fumaça; salta = respeita F.salta. Medidos contra uma referência de 512 amostras
QUALIDADES = {
    'rapida': dict(fator=.7, limiar=.1, volume=(4, 16), limpeza='ACCURATE'),
    'boa': dict(fator=1, limiar=.05, volume=(3, 24), limpeza='ACCURATE'),
    'alta': dict(fator=2, limiar=.03, volume=(3, 32), limpeza='ACCURATE'),
    'maxima': dict(fator=4, limiar=.015, volume=(2, 64), limpeza='ACCURATE', salta=False)}
a = argparse.ArgumentParser(allow_abbrev=False); a.add_argument('projeto'); a.add_argument('modo', choices=['filme', 'quadros', 'ensaio', 'textos', 'blend']); a.add_argument('--larg', type=int, default=1080); a.add_argument('--ts', default=''); a.add_argument('--cfg', default='{}'); a.add_argument('--amostras', type=int, default=16); a.add_argument('--motor', choices=['cycles', 'eevee'], default='cycles'); a.add_argument('--onde', choices=['colab', 'pc'], default='colab'); a.add_argument('--placa', default='L4'); a.add_argument('--espera', type=float, default=15)
for k in ('rapido', 'tudo', 'desligar', 'sozinha'): a.add_argument('--' + k, action='store_true')
o = a.parse_args(); o.placa = o.placa.upper(); P = R / 'projetos' / o.projeto; T = P / 'trabalho'; T.mkdir(parents=True, exist_ok=True); t0 = time.time()
C = dict(borrao=True, foco=True, brilho=True, vinheta=True, granulado=True, legenda=True, rotulos=True, qualidadeBlender='boa', desenhoBlender=720, fpsBlender=60, puloBlender=True, cor='#ffc23d', marca=False, segundos=0) | json.loads(o.cfg)
LIMITE = 12  # pior erro aceito num pedaço do quadro criado, de 0 a 255 (motor/pulo.py)
def para(m): anota(erro=m); sys.exit(f'PAROU: {m}')
def le(f):
    try: return json.loads(Path(f).read_text('utf-8-sig'))
    except (OSError, ValueError): return None
def anota(detalhe=None, feitos=None, falta=0, v=0, resta=None, erro=None):
    """a página Produção mostra o que está acontecendo; falhar aqui nunca para o desenho"""
    if os.environ.get('REELUMEN_ANDAMENTO') != '1': return
    f = T / 'andamento.json'
    try:
        j = json.loads(f.read_text('utf8')); j['atual'] = int(time.time() * 1000); j.pop('detalhe', None)
        if detalhe: j['detalhe'] = detalhe
        if erro: j['erro'] = erro[:600]
        if feitos is not None: j['desenho'] = dict(W=o.larg, H=o.larg * 16 // 9, fps=30, falta=falta, total=falta, plano=0, planos=[] if o.modo != 'filme' else [dict(i0=0, i1=falta, feitos=feitos, igual=False)], feitos=feitos, porSegundo=v, resta=resta, blender=True)
        n = f.with_suffix('.json.tmp'); n.write_text(json.dumps(j), 'utf8'); os.replace(n, f)
    except (OSError, ValueError): pass
if not (P / 'filme.py').exists(): para(f'este vídeo usa o Blender e ainda não tem a cena: escreva projetos/{o.projeto}/filme.py (guias/BLENDER.md)')
PAL, FRA = le(P / 'palavras.json'), le(P / 'frases.json')
if not PAL or not FRA: para(f'faltam os tempos da voz. Rode: node reelumen.mjs voz {o.projeto}')
QL = dict(QUALIDADES[C['qualidadeBlender']]); QL['digital'] = str(QL); W, H = o.larg, o.larg * 16 // 9
cfg = {k: C[k] for k in ('brilho', 'vinheta', 'granulado', 'legenda', 'rotulos', 'marca')}; pedido = lambda modo, W, amostras, **k: dict(modo=modo, W=W, H=W * 16 // 9, fps=30, dobro=C['fpsBlender'] == 60 and o.onde == 'colab', motor=o.motor, qualidade=QL if modo == 'filme' else None, amostras=amostras, borrao=C['borrao'], foco=C['foco'], **k)
def fotos():  # as mesmas de quadros do Three.js: trabalho/quadros/q_<segundo>.jpg
    d = T / 'quadros'; shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True); return d
def pinta(pedido, destino):
    if o.onde == 'pc': import local as onde
    else: import remoto as onde
    m = onde.desenha(o.projeto, pedido, destino, o, anota); para(m['erro']) if 'erro' in m else None; return m
def quadros():
    import monta; d = fotos(); b = T / 'fotos-blender'; shutil.rmtree(b, ignore_errors=True); m = pinta(pedido('quadros', W, 64, ts=[float(x) for x in o.ts.split(',') if x]), b)
    for f in sorted(b.glob('f_*.png')): i = int(f.stem[2:]); monta.foto(f, m, i, PAL, FRA, d / f'q_{i / m["fps"]:06.2f}.jpg', W, H, C['cor'], cfg)
    print(f'OK {len(list(d.glob("q_*.jpg")))} fotos em trabalho/quadros')
def ensaio():
    """o Blender roda aqui no processador, pequeno e com poucas amostras: serve para achar erro e ver o enquadramento"""
    import local; e = local.ensaio(P, fotos(), o.ts)
    if e: para('o filme deu erro:\n' + e)
def filme(so_textos=False):
    import monta; rap = '-rapido' if o.rapido else ''; G = W if o.rapido else min(W, C['desenhoBlender']); d = T / f"partes-blender-{G}{rap}{'-pc' if o.onde == 'pc' else ''}{'-eevee' if o.motor == 'eevee' else ''}"; d.mkdir(parents=True, exist_ok=True); mudo = T / f'mudo-{W}x{H}{rap}.mp4'
    fim = max(p['fim'] for p in PAL)
    if C['segundos'] and not o.rapido and fim > C['segundos'] + .5: para(f'Este vídeo tem mais de {fim:.0f} s. O plano Free vai até {C["segundos"]} s: encurte a narração ou ative o Pro.')
    if so_textos: m = le(d / 'meta.json') or para('ainda não há desenho pronto deste tamanho')
    else:
        m = pinta(pedido('filme', G, o.amostras, limiar=QL['limiar'], pulo=LIMITE if C['puloBlender'] and o.onde == 'colab' and QL.get('salta', True) else None, montagem=dict(W=W, H=H, cor=C['cor'], palavras=PAL, frases=FRA, rapido=o.rapido, lado=None, cfg=cfg), prontos=[] if o.tudo else [f.stem for f in d.glob('*.mp4') if f.stem != 'mudo']), d)
    if C['segundos'] and not o.rapido and m['duracao'] > C['segundos'] + .5: para(f'Este vídeo tem {m["duracao"]:.0f} s. O plano Free vai até {C["segundos"]} s.')
    partes = [d / f"{x['digital']}.mp4" for x in m['planos']]
    if falta := [p.name for p in partes if not p.exists()]: para(f'faltam {len(falta)} pedaços; rode de novo que ele continua')
    for f in d.glob('*.mp4'): f in partes or f.name == 'mudo.mp4' or f.unlink()  # versões antigas
    (T / 'sons.json').write_text(json.dumps(dict(duracao=m['duracao'], eventos=m['sons'])), 'utf8')
    if (d / 'mudo.mp4').exists() and not so_textos: (d / 'mudo.mp4').replace(mudo)
    else: print('Montando os textos no PC...'); anota('Montando os textos no PC.'); monta.filme(partes, m, PAL, FRA, mudo, W, H, C['cor'], cfg, o.rapido)
    anota(); print(f'OK {mudo.relative_to(R)} em {(time.time() - t0) / 60:.1f} min')
def blend():
    d = T / 'blend'; pinta(pedido('quadros', 540, 16, ts=[0.], blend=True), d); (P / 'saida').mkdir(exist_ok=True); shutil.move(d / 'filme.blend', P / 'saida/filme.blend'); print(f'PRONTO: projetos/{o.projeto}/saida/filme.blend')
if __name__ == '__main__':
    sys.path.insert(0, str(R / 'ferramentas/colab')); from colab import Falha; from local import SemBlender
    try: dict(filme=filme, quadros=quadros, ensaio=ensaio, textos=lambda: filme(True), blend=blend)[o.modo]()
    except (Falha, SemBlender, subprocess.TimeoutExpired) as e: para(str(e))
