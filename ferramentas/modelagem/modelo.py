#!/usr/bin/env python3
"""Decide entre Sculta e Python, compila e confere a malha.
  python ferramentas/modelagem/modelo.py decide "motor com interior" ["prédio ao fundo" ...]
  python ferramentas/modelagem/modelo.py compila <nome>     modelos/<nome>.sculta ou .py -> modelos/<nome>.glb
  python ferramentas/modelagem/modelo.py confere <arq.glb>
As regras e as exceções estão em guias/WORKFLOW-MODELOS.md."""
import json, re, struct, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np
RAIZ = Path(__file__).resolve().parents[2]; MOD = RAIZ / 'modelos'
FUNDO = 'fundo|longe|distante|horizonte|silhueta|figurante|desfocad'.split('|')   # começo da palavra, sem acento; $ = palavra inteira
INTERIOR = 'interior|interno|interna|dentro|corte$|cutaway|desmont|explodid|mecanismo|funciona|engrenagem'.split('|')
PERTO = 'perto|close|detalh|principal'.split('|')
OBJETO = {k: v.split('|') for k, v in {
    'orgânico': 'mapa|terreno|terra$|relevo|montanha|morro|deserto|areia|solo$|chao|grama|mato$|arvore|floresta|rocha|pedra|agua$|mar$|oceano|rio$|nuvem|nuvens|ceu$|soldado|pessoa|tripulante|piloto|rosto|pano$|bandeira|animal|animais',
    'construção': 'predio|edificio|casa$|casamata|cidade|rua$|estrada|muro|ruina|hangar|bunker|ponte$|base$|galpao|armazem',
    'veículo, máquina ou peça mecânica': 'carro$|carros$|moto$|trem$|trens$|bicicleta|guindaste|escavadeira|trator|elevador|robo|relogio|bomba|valvula|maquina|tanque|blindad|aviao|avioes|caca$|jato|helicoptero|drone|navio|submarino|barco|missil|misseis|foguete|torpedo|bomba|canhao|canhoes|obus|arma$|armamento|fuzil|fuzis|pistola|metralhadora|lancador|municao|municoes|projetil|projeteis|granada|mina$|radar|motor$|motores|turbina|caminhao|caminhoes|jipe|veiculo|torre$|peca|capsula|culatra|esteira'}.items()}
def decide(txt):
    """Manda o objeto principal, que é o primeiro citado: "navio no mar" é navio."""
    p = re.findall(r'[a-z0-9]+', unicodedata.normalize('NFD', txt.lower()).encode('ascii', 'ignore').decode())
    if 'sem' in p: k = p.index('sem'); p = p[:k] + p[k + 2:]   # "sem interior" não conta
    bate = lambda x, l: any(re.match(q[:-1] + 's?$' if q.endswith('$') else q, x) for q in l); tem = lambda l: next((x for x in p if bate(x, l)), None)
    obj, nome = next(((k, x) for x in p for k, l in OBJETO.items() if bate(x, l)), (None, None))
    if obj == 'orgânico': return 'python', f'forma orgânica ("{nome}")'
    if x := tem(INTERIOR): return 'sculta', f'tem interior, corte ou mecanismo ("{x}")'
    if obj == 'construção': return 'python', f'construção de cenário ("{nome}")'
    if obj: return 'sculta', f'{obj} ("{nome}")'
    if x := tem(FUNDO): return 'sculta', f'objeto de fundo ("{x}"), com pouco detalhe'
    if x := tem(PERTO): return 'sculta', f'aparece de perto ("{x}")'
    return 'python', 'INCERTO: diga se é mecânico, se tem interior e se aparece de perto'
def malha(arq):
    b = Path(arq).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; tri = 0; ruins = {}
    def acc(i):
        c = j['accessors'][i]; v = j['bufferViews'][c['bufferView']]; o = v.get('byteOffset', 0) + c.get('byteOffset', 0); t = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[c['componentType']]); k = {'VEC3': 3, 'SCALAR': 1}[c['type']]; st = v.get('byteStride') or t.itemsize * k
        return np.ndarray((c['count'], k), t, B, o, (st, t.itemsize))
    feito = {}
    for no in j['nodes']:
        if 'mesh' not in no: continue
        if no['mesh'] not in feito:
            q = x = 0
            for p in j['meshes'][no['mesh']]['primitives']:
                P = np.round(acc(p['attributes']['POSITION']).astype(float) * 1e5).astype(np.int64); iv = np.unique(P, axis=0, return_inverse=True)[1].ravel(); F = iv[acc(p['indices']).ravel().astype(int)].reshape(-1, 3); q += len(F)
                F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); m = len(P) + 1; u, ix = np.unique(np.r_[E[:, 0] * m + E[:, 1], E[:, 1] * m + E[:, 0]], return_inverse=True); s = np.bincount(ix.ravel(), np.r_[np.ones(len(E)), -np.ones(len(E))]); x += int(np.abs(s).sum() / 2)
            feito[no['mesh']] = q, x
        q, x = feito[no['mesh']]; tri += q
        if x: ruins[no.get('name', '?')] = x
    print(f"{Path(arq).name}: {tri} triângulos, {len(j['nodes'])} nós, {len(b) // 1024} KB, " + (f'{sum(ruins.values())} bordas abertas em {len(ruins)} nós: {", ".join(list(ruins)[:8])}' if ruins else 'malha fechada'))
    return not ruins
def compila(nome):
    s, p, g = MOD / f'{nome}.sculta', MOD / f'{nome}.py', MOD / f'{nome}.glb'
    if s.exists() and p.exists(): sys.exit(f'Há {s.name} e {p.name}: os dois gerariam {g.name}. Renomeie um.')
    if not s.exists() and not p.exists(): sys.exit(f'Não achei modelos/{nome}.sculta nem modelos/{nome}.py')
    antes = g.stat().st_mtime_ns if g.exists() else 0
    if s.exists():
        if not (RAIZ / 'ferramentas/modelagem/sculta/node_modules/sculta-3d').exists(): sys.exit('Falta o Sculta. Rode: npm install --prefix ferramentas/modelagem/sculta')
        r = subprocess.run(['node', str(RAIZ / 'ferramentas/modelagem/sculta/node_modules/sculta-3d/bin/sculta.mjs'), 'eval', '--scene', '--strict', '--critique', '--profile', 'visual', '--out', str(g), str(s)], capture_output=True, text=True, encoding='utf8', errors='replace', cwd=RAIZ)
        t = r.stdout + r.stderr; (MOD / 'sculta.log').write_text(t, encoding='utf8')
        for l in t.splitlines():
            if re.match(r'ERR|instances', l): print(l[:400])
        anon = [i for i, l in enumerate(s.read_text(encoding='utf8').splitlines(), 1) if re.search(r'\binst\(', l) and 'name=' not in l and not l.lstrip().startswith('#')]
        if anon: print(f'ERRO: inst sem name= nas linhas {anon} (um apaga o outro)'); r.returncode = r.returncode or 1
        print(f"Sculta: {len(re.findall('WT=ok NM=0 B=0', t))} peças fechadas, {t.count('lint[')} avisos (modelos/sculta.log)")
    else:
        r = subprocess.run([sys.executable, str(p)], capture_output=True, text=True, encoding='utf8', errors='replace', cwd=RAIZ, env={**__import__('os').environ, 'PYTHONIOENCODING': 'utf8', 'PYTHONPATH': str(Path(__file__).resolve().parent)}); print('\n'.join((r.stdout + r.stderr).splitlines()[-4:]))
    if r.returncode or not g.exists() or g.stat().st_mtime_ns == antes: sys.exit(f'FALHOU: {g.name} não foi gerado sem erro')
    ok = malha(g)
    if s.exists() and not ok: sys.exit(1)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); sys.stderr.reconfigure(encoding='utf8'); a = sys.argv[1:]
    if len(a) < 2 or a[0] not in ('decide', 'compila', 'confere'): sys.exit(__doc__)
    if a[0] == 'decide':
        for x in a[1:]: m, q = decide(x); print(f'{m.upper():7} {x}  <- {q}')
    elif a[0] == 'compila': compila(a[1])
    else: malha(a[1])
