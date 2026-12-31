"""Desenha o filme do Blender neste PC, sem Colab. Usa a placa de vídeo se o Cycles aceitar (NVIDIA de 2014 em diante); senão, o processador, que é muito lento.
Aqui saem 30 quadros por segundo: tirar o tremido e criar os quadros do meio é trabalho da máquina do Colab."""
import json, os, re, shutil, subprocess, time
from pathlib import Path
M = Path(__file__).resolve().parent; R = M.parents[1]
JANELA = dict(creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
class SemBlender(Exception): pass
def python():
    """o Python que tem o Blender (biblioteca bpy): da variável, de python.txt ou de motores/blender/venv"""
    t = M / 'python.txt'; L = [os.environ.get('REELUMEN_BLENDER_PY'), t.read_text('utf-8-sig').strip() if t.exists() else None, M / 'venv/Scripts/python.exe', M / 'venv/bin/python']; f = next((x for x in L if x and Path(x).exists()), None)
    if not f: raise SemBlender('falta o Blender neste PC, que é opcional. Como instalar: guias/BLENDER.md, parte "Blender no PC". Sem ele, use o Colab: --onde colab')
    return str(f)
def ambiente(P): return {**os.environ, 'PYTHONUTF8': '1', 'REELUMEN_ACERVO': os.environ.get('REELUMEN_ACERVO', str(M / 'acervo')), 'REELUMEN_MODELOS': str(R / 'modelos'), 'REELUMEN_PROJETO': str(P)}
def ensaio(P, destino, ts):
    r = subprocess.run([python(), '-X', 'utf8', str(M / 'motor/ensaio.py'), str(P), str(destino), ts], capture_output=True, text=True, encoding='utf8', errors='replace', env=ambiente(P), **JANELA); print('\n'.join(l for l in r.stdout.splitlines() if re.search(r'^\d+ s |^foto|^AVISO', l)))
    return '' if not r.returncode else '\n'.join((r.stderr or r.stdout).splitlines()[-8:])
def le(f):
    try: return json.loads(f.read_text('utf8'))
    except (OSError, ValueError): return None
def desenha(projeto, pedido, destino, o, avisa=lambda *a, **k: None):
    """como remoto.desenha: deixa os pedaços e o meta.json em destino. Parou no meio? Os quadros prontos ficam e o próximo comando continua"""
    P = R / 'projetos' / projeto; RB = P / 'trabalho/blender-pc'; filme = pedido['modo'] == 'filme'; pedido = dict(pedido, dobro=False); destino.mkdir(parents=True, exist_ok=True); RB.mkdir(parents=True, exist_ok=True)
    if filme: pedido['qualidade'] = dict(pedido['qualidade'], salta=False)
    for f in ('andamento.json', 'nomes.json'): (RB / f).unlink(missing_ok=True)
    shutil.rmtree(RB / 'saida', ignore_errors=True); (RB / 'pedido.json').write_text(json.dumps(pedido), 'utf8'); avisa('Montando a cena no Blender deste PC.'); print('Montando a cena no Blender deste PC...', flush=True)
    feitos, dito, ult, tipo = set(), set(), 0, None
    with open(RB / 'log.txt', 'w', encoding='utf8') as log:
        p = subprocess.Popen([python(), '-X', 'utf8', str(M / 'motor/roda.py')], stdout=log, stderr=log, env={**ambiente(P), 'REELUMEN_RB': str(RB)}, **JANELA)
        try:
            while True:
                fim = p.poll() is not None; a = le(RB / 'andamento.json') or {}
                for l in a.get('avisos', []):
                    if l not in dito: dito.add(l); print('  ' + l, flush=True)
                if a.get('estado') == 'erro': return dict(erro='o filme deu erro:\n' + a['erro'])
                if a.get('placa') == 'CPU' and tipo is None: tipo = 'CPU'; print('AVISO: o Cycles não aceitou a placa de vídeo deste PC e vai usar o processador. Um vídeo inteiro pode levar muitas horas.', flush=True)
                if filme:
                    for b in le(RB / 'nomes.json') or []:  # cada pedaço completo vira vídeo na hora e solta o espaço das imagens
                        d, n = RB / 'quadros' / b['digital'], b['i1'] - b['i0']
                        if b['digital'] in feitos or (destino / f"{b['digital']}.mp4").exists() or not d.exists() or len(list(d.glob('[0-9]*.png'))) < n: continue
                        t = destino / f"{b['digital']}.tmp.mp4"; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(pedido['fps']), '-i', str(d / '%05d.png'), '-frames:v', str(n), '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv444p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', str(t)], check=True, **JANELA)
                        t.replace(destino / f"{b['digital']}.mp4"); feitos.add(b['digital']); shutil.rmtree(d, ignore_errors=True)
                if a.get('estado') in ('desenhando', 'pronto') and a.get('falta'):
                    v = a['feitos'] / a['tempo'] if a['feitos'] > 1 else 0; resta = (a['falta'] - a['feitos']) / v if v else None; avisa('Desenhando neste PC, com ray tracing.', a['feitos'], a['falta'], v, resta)
                    if v and time.time() - ult > 20: ult = time.time(); print(f"  {a['feitos']}/{a['falta']} quadros | {1 / v:.0f} s por quadro | falta {resta / 60:.0f} min", flush=True)
                if fim: break
                time.sleep(1)
        finally: p.poll() is None and p.kill()
    if a.get('estado') != 'pronto': return dict(erro='o Blender fechou antes da hora:\n' + (RB / 'log.txt').read_text('utf8', 'replace')[-1200:])
    m = le(RB / 'saida/meta.json'); shutil.copy2(RB / 'saida/meta.json', destino / 'meta.json')
    for f in [*(RB / 'saida').glob('f_*.png'), *(RB / 'saida').glob('filme.blend')]: shutil.move(f, destino / f.name)
    return m
