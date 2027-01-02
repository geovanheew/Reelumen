"""python ferramentas/colab/nuvem.py <projeto> [--placa L4|T4] [--espera 15] [--navegadores 5] [--sozinha] [--desligar] + as opções do render.mjs
Desenha o filme do Three.js na placa de vídeo do Google Colab. No PC ficam o 3D, o roteiro, a voz, o som e a montagem final.
  1. o PC abre o filme uma vez, sem desenhar, e lista os planos e os arquivos usados (render.mjs --lista)
  2. sobem só os arquivos que a máquina ainda não tem
  3. a máquina desenha (ferramentas/colab/desenha.mjs) e cada plano desce assim que fica pronto: se ela cair, só falta o resto
  4. o PC junta os planos no mesmo trabalho/mudo-*.mp4 de sempre"""
import argparse, hashlib, io, json, os, re, subprocess, sys, time, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import colab as C
from colab import Caiu, Falha, R, diz
B = '/content/rl'
INICIA = f"""cd {B} && exec > log.txt 2>&1
if [ ! -f /content/reelumen-three.ok ]; then
  curl -sSfL --retry 3 -o /content/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  (apt-get -qq update; apt-get -qq install -y /content/chrome.deb libvulkan1 fonts-liberation ffmpeg) > apt.txt 2>&1
  mkdir -p /etc/vulkan/icd.d /usr/share/glvnd/egl_vendor.d  # o Colab tem o driver de vídeo da NVIDIA, mas não diz ao Chrome onde ele está
  echo '{{"file_format_version":"1.0.1","ICD":{{"library_path":"libEGL_nvidia.so.0","api_version":"1.3.0"}}}}' > /etc/vulkan/icd.d/nvidia_icd.json
  echo '{{"file_format_version":"1.0.0","ICD":{{"library_path":"libEGL_nvidia.so.0"}}}}' > /usr/share/glvnd/egl_vendor.d/10_nvidia.json
  google-chrome --version && node --version && ffmpeg -version | head -1 && touch /content/reelumen-three.ok || {{ tail -5 apt.txt; echo 1 > fim.txt; exit 1; }}
fi
cat pacote.zip.* > pacote.zip && python3 -m zipfile -e pacote.zip . && rm -f pacote.zip pacote.zip.* && ls arq > tem.txt || {{ echo 1 > fim.txt; exit 1; }}
node desenha.mjs {B}; echo $? > fim.txt
"""
ZERA = f"""pkill -9 -f "desenha.mjs {B}"; pkill -9 chrome; mkdir -p {B}/arq; rm -f {B}/estado.json {B}/fim.txt {B}/log.txt {B}/ultimo.jpg {B}/partes/*.tmp"""
def fontes(textos):
    """([dict(familia, peso, arq)], [nomes que não podem ir]) das fontes do Windows que o filme cita e que a máquina do Google não tem.
    Só sobem as que o próprio dono da fonte deixa usar por um tempo em outro computador (OS/2 fsType 0 ou 8), e somem com a máquina"""
    if os.name != 'nt': return [], []
    try: import winreg; from fontTools.ttLib import TTFont
    except ImportError: diz('AVISO: sem a biblioteca fonttools, as letras saem com outra fonte. Rode: python -m pip install -r ferramentas/colab/requirements-colab.txt'); return [], []
    k = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r'SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts'); reg = [winreg.EnumValue(k, i)[:2] for i in range(winreg.QueryInfoKey(k)[1])]
    usos = ' '.join(re.findall(r'px[^`;\n]{0,80}', textos)); fina = re.search(r'\b[123]00 \S*px', textos); sim, nao = [], []; base = lambda n: re.sub(r'( (Thin|Light|Semilight|Regular|Medium|Semibold|Bold|Black|Italic|Oblique|Narrow|Condensed))* \((TrueType|OpenType)\)$', '', n)
    for nome, arq in reg:
        f = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts' / str(arq)
        if f.suffix.lower() not in ('.ttf', '.otf') or 'Italic' in nome or not fina and re.search('Thin|Light', nome) or not re.search(rf'(?<![\w-]){re.escape(base(nome))}(?![\w-])', usos) or not f.exists(): continue
        with TTFont(f, lazy=True) as t: x = t['OS/2']; n = t['name']; familia = n.getDebugName(16) or n.getDebugName(1); livre = x.fsType & 0xF in (0, 8); peso = x.usWeightClass; normal = x.usWidthClass == 5
        if normal: sim.append(dict(familia=familia, peso=peso, arq=f)) if livre else nao.append(familia)
    return sim, sorted(set(nao))
def anota(D=None, detalhe=None):
    """a página Produção mostra o que está acontecendo; falhar aqui nunca para o desenho"""
    if os.environ.get('REELUMEN_ANDAMENTO') != '1': return
    f = TRAB / 'andamento.json'
    try:
        j = json.loads(f.read_text('utf8')); j['atual'] = int(time.time() * 1000); j.pop('detalhe', None)
        if detalhe: j['detalhe'] = detalhe
        if D: j['desenho'] = D
        n = f.with_suffix('.json.tmp'); n.write_text(json.dumps(j), 'utf8'); os.replace(n, f)
    except (OSError, ValueError): pass
def pacote(O, arquivos, tem, letras):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED, compresslevel=3) as z:
        for f, s in [*((R / rel, s) for rel, s in arquivos.items()), *((x['arq'], x['resumo']) for x in letras)]:
            if s not in tem and f'arq/{s}' not in z.NameToInfo: z.write(f, f'arq/{s}')
        z.write(R / 'ferramentas/colab/desenha.mjs', 'desenha.mjs');
        z.writestr('ordem.json', json.dumps(dict(W=O['W'], H=O['H'], fps=O['fps'], codec=O['codec'], url=O['url'], planos=O['planos'], arquivos=arquivos, fontes=[dict(familia=x['familia'], peso=x['peso'], arq=x['resumo']) for x in letras], navegadores=o.navegadores)))
    return b.getvalue()
def desenha(O):
    resumo = lambda f: hashlib.sha1(f.read_bytes()).hexdigest(); arquivos = {a: resumo(R / a) for a in O['arquivos']}; destino = Path(O['partes']); destino.mkdir(parents=True, exist_ok=True)
    fts, sem = fontes(' '.join((R / a).read_text('utf8', 'replace') for a in O['arquivos'] if a.endswith('.js') and not a.startswith('node_modules')))
    if sem: diz(f'AVISO: a fonte {", ".join(sem)} não pode ser usada fora deste PC. No Colab a letra vai ser outra.')
    falta = sum(p['i1'] - p['i0'] for p in O['planos'] if not p['pronto']); total = sum(p['i1'] - p['i0'] for p in O['planos'])
    anota(detalhe=f'Pedindo uma placa {o.placa} ao Google Colab.'); C.liga(o.placa, o.espera, o.projeto, o.sozinha); t1 = time.time()
    C.vigia(B); tem = set((C.traz(f'{B}/tem.txt') or b'').decode().split()); b = pacote(O, arquivos, tem, [dict(x, resumo=resumo(x['arq'])) for x in fts]); diz(f'Enviando {len(b) / 1e6:.1f} MB para o Colab...'); anota(detalhe=f'Enviando {len(b) / 1e6:.0f} MB para o Colab.')
    C.envia_grande(b, f'{B}/pacote.zip'); C.comeca(INICIA, ZERA); cel = C.segura(f'{B}/fim.txt'); diz(f'Enviado em {time.time() - t1:.0f} s. A máquina está se preparando (na primeira vez, instala o Chrome: menos de 1 minuto).'); anota(detalhe='A máquina do Colab está se preparando.')
    desce = ThreadPoolExecutor(3); vindo, pedi, ditos, erros, ult, tvivo, vista = [], set(), set(), 0, 0, 0, time.time()
    try:
        while True:
            time.sleep(1.5); C.pulsa(B)
            try:
                x = C.traz(f'{B}/estado.json'); acabou = x is None and C.traz(f'{B}/fim.txt'); erros = 0
                if acabou: x = C.traz(f'{B}/estado.json')  # trabalho curto começa e termina entre as duas perguntas
            except (Falha, subprocess.TimeoutExpired) as e:
                erros += 1
                if not C.ligada(): raise Caiu('O Google desligou a máquina.')
                if erros >= 6: raise Falha(f'Perdi o contato com o Colab: {e}')
                time.sleep(8); continue
            if x is None:
                if acabou: raise Falha('A máquina não conseguiu se preparar:\n' + (C.traz(f'{B}/log.txt') or b'').decode('utf8', 'replace')[-900:])
                if time.time() - vista > 60:  # sem notícia: arquivo que não existe e máquina que caiu respondem igual
                    if not C.ligada(): raise Caiu('O Google desligou a máquina.')
                    if time.time() - t1 > 900: raise Falha('A máquina ligou, mas não começou a desenhar em 15 minutos.')
                    vista = time.time()
                continue
            vista = time.time(); E = json.loads(x)
            for a in E['avisos']:
                if a not in ditos: ditos.add(a); diz('  aviso', a)
            if E['estado'] == 'erro': raise Falha(E['erro'])
            for d in E['prontos']:
                if d not in pedi: pedi.add(d); vindo.append(desce.submit(C.baixa, f'{B}/partes/{d}.mp4', destino / f'{d}.mp4'))
            v = E['feitos'] / E['t'] if E['t'] else 0; resta = (E['falta'] - E['feitos']) / v if v else None
            if E['estado'] == 'desenhando' and E['feitos']:
                vivo = max((k for k, p in enumerate(E['planos']) if p['feitos'] and not p.get('fim')), default=0); anota(dict(W=O['W'], H=O['H'], fps=O['fps'], falta=E['falta'], total=total, plano=vivo, planos=E['planos'], feitos=E['feitos'], porSegundo=v, resta=resta), f'Desenhando na {o.placa} do Colab.')
                if E['t'] > 8 and time.time() - ult > 15: ult = time.time(); diz(f"  {E['feitos']}/{E['falta']} quadros | {v:.1f} por segundo | falta {resta / 60:.1f} min | termina às {time.strftime('%H:%M', time.localtime(time.time() + resta))}")
                if os.environ.get('REELUMEN_ANDAMENTO') == '1' and time.time() - tvivo > 6: tvivo = time.time(); desce.submit(C.baixa, f'{B}/ultimo.jpg', TRAB / 'ultimo.jpg')
            if E['estado'] == 'pronto': break
        [f.result() for f in vindo]; ruins = [k + 1 for k, p in enumerate(O['planos']) if not (destino / f"{p['digital']}.mp4").exists()]
        if ruins: raise Falha(f'Os planos {ruins} não desceram do Colab. Rode de novo: o que já desceu é aproveitado.')
        diz(f"Desenhado na {o.placa}: {E['falta']} quadros em {E['t']:.0f} s ({E['falta'] / max(1, E['t']):.1f} por segundo). Com envio e preparo: {time.time() - t1:.0f} s.")
    finally: cel.kill(); desce.shutdown(wait=True, cancel_futures=True)
def junta(O):
    P = Path(O['partes']); l = P / 'lista.txt'; l.write_text(''.join(f"file '{(P / (p['digital'] + '.mp4')).as_posix()}'\n" for p in O['planos']), 'utf8')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(l), '-c', 'copy', '-movflags', '+faststart', O['saida']], check=True, **C.JANELA)
    if not O['trecho']: [f.unlink() for f in P.iterdir() if f.suffix in ('.mp4', '.tmp') and f.name.split('.')[0] not in {p['digital'] for p in O['planos']}]  # versões antigas dos planos
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); a = argparse.ArgumentParser(allow_abbrev=False); a.add_argument('projeto'); a.add_argument('--placa', default='L4'); a.add_argument('--espera', type=float, default=15); a.add_argument('--navegadores', type=int, default=5); a.add_argument('--sozinha', action='store_true'); a.add_argument('--desligar', action='store_true'); o, resto = a.parse_known_args(); o.placa = o.placa.upper()
    TRAB = R / 'projetos' / o.projeto / 'trabalho'; TRAB.mkdir(parents=True, exist_ok=True); ordem = TRAB / 'nuvem.json'; ok = False
    diz('Lendo o filme no PC, sem desenhar...'); anota(detalhe='Lendo o filme no PC, sem desenhar.'); r = subprocess.run(['node', str(R / 'ferramentas/video/render.mjs'), o.projeto, *resto, '--lista', str(ordem)], cwd=R, env={**os.environ, 'REELUMEN_ANDAMENTO': ''}, **C.JANELA)
    if r.returncode: sys.exit(r.returncode)
    O = json.loads(ordem.read_text('utf8'))
    try:
        for vez in range(4):
            if all(p['pronto'] for p in O['planos']): diz('Todos os planos já estavam prontos.'); break
            try: desenha(O); break
            except Caiu as e:
                if vez == 3: raise
                diz(f'{e} Ligando outra e continuando de onde parou.'); C.DONO.unlink(missing_ok=True); C._maq.clear()
                for p in O['planos']: p['pronto'] = (Path(O['partes']) / f"{p['digital']}.mp4").exists()
        anota(); junta(O); diz(f"OK {Path(O['saida']).relative_to(R)}"); ok = True
    except (Falha, subprocess.TimeoutExpired) as e: diz(f'PAROU: {e}'); anota(); sys.exit(1)
    finally:
        try: C.fecha(o.desligar and ok) if C.ligada() else None
        except (Falha, subprocess.TimeoutExpired): pass
