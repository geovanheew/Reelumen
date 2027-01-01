"""Acabamento, na máquina do Colab, AO MESMO TEMPO que os Blenders desenham. A cada bloco pronto: tira o tremido (firme.py), cria os quadros que faltam (meio.py) e já monta o trecho do vídeo. No fim, só junta.
Numeração: com pedido['dobro'], o quadro i do Blender vira 2i no vídeo. 2i + 1 é criado, ou desenhado de verdade (m00012.png) nos trechos de F.dobra. Nos trechos de F.salta só um quadro sim, um não é desenhado."""
import bisect, json, os, shutil, subprocess, sys, time, traceback
from pathlib import Path
from multiprocessing import Pool, Process
RB = Path('/content/rb'); LADO = Path('/content/lado'); sys.path.insert(0, str(RB / 'motor')); import cv2, firme, meio
def anota(**k): t = RB / 'firme.tmp'; t.write_text(json.dumps(k)); t.rename(RB / 'firme.json')
def filtra(a): fs, i, sai = a; firme.um((fs, i, sai, 2, 14.), Path(fs[i]).stem + '.bmp')  # passagem em BMP: gravar PNG custava mais que a conta
def recria(a):
    x, y, L, q = a; cv2.setNumThreads(1); p, n = cv2.imread(str(x)), y and cv2.imread(str(y))
    for (t, s), im in zip(L, [p] * len(L) if n is None or not p.any() or not n.any() else meio.varios(p, n, [t for t, _ in L])): cv2.imwrite(str(s), im, q)
JPG = [cv2.IMWRITE_JPEG_QUALITY, 95]
def grava(a):
    """bloco pronto em 10 bits (fica guardado no PC) e, se der, o trecho já montado com brilho e textos"""
    n, ini, tot, d, S, mt, M, k = a; s = Path(S) / f'{n}.mp4'; fps = M['fps']
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(fps), '-start_number', str(ini), '-i', f'{d}/%05d.bmp', '-frames:v', str(tot), '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv444p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', str(s)], check=True)
    if mt:
        if any(t['tipo'] == 'compara' and t['a'] * fps < ini + tot and ini < t['z'] * fps for t in M['textos']):
            while not (RB / 'lado/pronto').exists(): time.sleep(.5)
        import monta; monta.fatia(([s], ini, str(RB / 'fatias' / f'{k:03d}.mp4'), M, mt['palavras'], mt['frases'], mt['W'], mt['H'], mt['cor'], {**mt['cfg'], 'lado': str(LADO / 'dois') if mt['lado'] else None}, mt['rapido'], cv2.imread(f'{d}/{ini:05d}.bmp').shape[1], k))
    shutil.rmtree(d, ignore_errors=True); return n  # em BMP, um bloco ocupa uns 200 MB
def lado(vz):
    """imagens da comparação: sobem uma vez só e aqui ganham os quadros do meio"""
    while not (RB / 'lado/ok').exists(): time.sleep(.5)
    m = (RB / 'lado/ok').read_text() + f' x{vz}'; D = LADO / 'dois'; ok = LADO / 'dois.txt'
    if not ok.exists() or ok.read_text() != m:
        subprocess.run(['rm', '-rf', str(D)]); D.mkdir(); L = sorted((LADO / 'um').glob('*.jpg')); [os.link(a, D / f'{int(a.stem) * vz:05d}.jpg') for a in L]
        if vz == 2:
            with Pool(10) as p: p.map(recria, [(a, b, [(.5, D / f'{int(a.stem) * 2 + 1:05d}.jpg')], JPG) for a, b in zip(L, [*L[1:], None])], 2)
        ok.write_text(m)
    (RB / 'lado/pronto').write_text('ok')
def principal():
    P = json.loads((RB / 'pedido.json').read_text())
    if P['modo'] != 'filme': return
    vz = 2 if P.get('dobro') else 1; mt = P.get('montagem'); acabou = RB / 'blenders.txt'; os.environ['REELUMEN_FONTE'] = str(RB / 'fonte.ttf')
    if not subprocess.run('ffmpeg -v error -f lavfi -i testsrc2=s=1080x1920:r=30:d=0.2 -pix_fmt yuv420p -c:v h264_nvenc -f null -', shell=True, capture_output=True).returncode: os.environ['REELUMEN_NVENC'] = '1'
    if mt and mt['lado']: rl = Process(target=lado, args=(vz,)); rl.start()
    while not (RB / 'nomes.json').exists():
        if acabou.exists(): raise SystemExit('os Blenders não começaram')
        time.sleep(.5)
    M = json.loads((RB / 'saida/meta.json').read_text()); B = M['planos']; S = RB / 'firmes'; S.mkdir(exist_ok=True); (RB / 'fatias').mkdir(exist_ok=True); Q = lambda b, i, m='': RB / 'quadros' / b['digital'] / f"{m}{i - b['i0']:05d}.png"; dobra = set(M.get('dobra', [])); salta = set(M.get('salta', [])); soltos = {}
    M2 = json.loads(json.dumps(M)); M2['fps'] *= vz; M2['total'] *= vz
    for b in M2['planos']: b['i0'] *= vz; b['i1'] *= vz
    if vz == 2:
        for t in M2['textos']: p = {int(q): (x, y) for q, x, y in t.get('pontos', [])}; t['pontos'] = [[2 * q, *v] for q, v in p.items()] + [[2 * q + 1, *[(u + w) / 2 for u, w in zip(v, p.get(q + 1, v))]] for q, v in p.items()]
    (S / 'meta.json').write_text(json.dumps(M2)); prontos = []; espera = []; fila = [k for k, b in enumerate(B) if b['digital'] not in set(P['prontos'])]; tot = len(fila); plano = lambda b: b['digital'].rsplit('-', 1)[0]
    with Pool(9) as pc, Pool(4) as pm:
        while mt and not (RB / 'fonte.ttf').exists() and not acabou.exists(): time.sleep(.5)
        def colhe():
            for r in list(espera):
                if r.ready(): prontos.append(r.get()); espera.remove(r)
            anota(estado='acabamento', feitos=len(prontos), falta=tot, prontos=list(prontos))
        while fila:
            fez = False
            for k in list(fila):
                b = B[k]; viz = [x for x in B[max(0, k - 1):k + 2] if plano(x) == plano(b)]; de = {i: x for x in viz for i in range(x['i0'], x['i1'])}; quer = [i for i in range(b['i0'] - 4, b['i1'] + 5) if i in de]
                if P.get('pulo'):  # cada bloco diz, ao terminar, quais quadros não precisou desenhar
                    for x in viz:
                        j = RB / 'quadros' / x['digital'] / 'pula.json'
                        if x['digital'] not in soltos and j.exists(): soltos[x['digital']] = 1; salta.update(json.loads(j.read_text()))
                    if not acabou.exists() and any(x['digital'] not in soltos and x['i1'] - x['i0'] >= 5 for x in viz): continue
                L = sorted([(i * vz, Q(de[i], i)) for i in quer if i not in salta] + [(2 * i + 1, Q(de[i], i, 'm')) for i in quer if i in dobra])
                if not all(f.exists() for _, f in L):
                    if not acabou.exists(): continue
                    L = [x for x in L if x[1].exists()]  # retomada depois de queda: faltam só vizinhos
                a, z = b['i0'] * vz, b['i1'] * vz; d = RB / 'lisos' / b['digital']; e = RB / 'ordem' / b['digital']; d.mkdir(parents=True, exist_ok=True); e.mkdir(parents=True, exist_ok=True); fs = []; J = [j for j, _ in L]
                for j, f in L: x = e / f'{j:05d}.png'; x.exists() or x.symlink_to(f); fs.append(x)
                pares = {}
                for j in range(a, z):
                    n = bisect.bisect_left(J, j)
                    if n < len(J) and J[n] == j: pares.setdefault((n, n), []); continue
                    pares.setdefault((max(0, n - 1), n if 0 < n < len(J) else None), []).append(j)
                usa = sorted({i for p in pares for i in p if i is not None}); pc.map(filtra, [(fs, i, d) for i in usa], max(2, -(-len(usa) // 8)))
                pc.map(recria, [(d / f'{fs[p].stem}.bmp', d / f'{fs[n].stem}.bmp' if n is not None else None, [((j - J[p]) / (J[n] - J[p]) if n is not None else 0, d / f'{j:05d}.bmp') for j in js], []) for (p, n), js in pares.items() if js], 2)
                espera.append(pm.apply_async(grava, ((b['digital'], a, z - a, str(d), str(S), mt, M2, k),))); fila.remove(k); fez = True; colhe(); break
            colhe()
            if not fez: time.sleep(.7)
        while espera: colhe(); time.sleep(.3)
        colhe()
    F = sorted((RB / 'fatias').glob('*.mp4')); pronto = 0
    if mt and len(F) == len(B): (RB / 'junta.txt').write_text(''.join(f"file '{f}'\n" for f in F)); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(RB / 'junta.txt'), '-c', 'copy', '-movflags', '+faststart', str(RB / 'mudo.mp4')], check=True); pronto = 1
    anota(estado='pronto', feitos=tot, falta=tot, prontos=prontos, montado=pronto)
if __name__ == '__main__':
    try: principal()
    except BaseException as e: traceback.print_exc(); anota(estado='erro', erro=f'acabamento: {traceback.format_exc()[-900:]}'); os._exit(1)
