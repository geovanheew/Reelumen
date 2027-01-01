"""Leva o filme do Blender para o Google Colab e traz os pedaços prontos. A conversa com o Colab é de ferramentas/colab/colab.py, a mesma do Three.js."""
import io, json, re, subprocess, sys, time, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
M = Path(__file__).resolve().parent; sys.path.insert(0, str(M.parents[1] / 'ferramentas/colab')); import colab as C
from colab import Caiu, Falha, R, diz, envia, traz, baixa
BLENDER = '5.2.6'; BLENDERS = 4  # quantos dividem o filme em máquina com 8 processadores ou mais (L4 e T4 High-RAM)
B = f'/content/blender-{BLENDER}-linux-x64'; RB = '/content/rb'
ZERA = f"""cd /content; pkill -9 -f {B}/blender; pkill -9 -f motor/fecha.py; mkdir -p rb/saida rb/lado
rm -rf rb/motor rb/projeto rb/arquivos rb/andamento* rb/n.txt rb/nomes.json rb/pega rb/firme* rb/lisos rb/ordem rb/fatias rb/blenders.txt rb/fonte.ttf rb/mudo* rb/fim.txt rb/log*.txt; rm -f rb/lado/*"""
INICIA = f"""cd /content; exec > rb/log-inicio.txt 2>&1; python3 -m zipfile -e rb/pacote.zip rb
if [ ! -f {B}/ok ]; then
  (apt-get -qq update; apt-get -qq install -y libxkbcommon0 libsm6 libxi6 libxxf86vm1 libxfixes3 libgl1 libegl1) > /dev/null 2>&1 &
  curl -sSfL --retry 3 https://download.blender.org/release/Blender{BLENDER[:3]}/blender-{BLENDER}-linux-x64.tar.xz | tar -xJ; wait
  mkdir -p /usr/share/glvnd/egl_vendor.d; echo '{{"file_format_version":"1.0.0","ICD":{{"library_path":"libEGL_nvidia.so.0"}}}}' > /usr/share/glvnd/egl_vendor.d/10_nvidia.json  # o EEVEE precisa achar o driver de vídeo da NVIDIA
  {B}/blender -b --version && touch {B}/ok || {{ cp rb/log-inicio.txt rb/log.txt; echo 1 > rb/fim.txt; exit 1; }}
fi
if [ -f rb/projeto/sim/fogo.py ] && ! cat rb/projeto/sim/fogo.py rb/projeto/sim/*.npz | cmp -s - sim/feito; then  # fogo simulado: uns 5 min, só na primeira vez ou se a simulação mudou
  rm -rf sim; mkdir -p sim; cp rb/projeto/sim/*.npz sim/; {B}/blender -b --factory-startup --python rb/projeto/sim/fogo.py -- /content/sim 100 && cat rb/projeto/sim/fogo.py rb/projeto/sim/*.npz > sim/feito
fi
N=1; [ $(nproc) -ge 8 ] && grep -q '"modo": "filme"' rb/pedido.json && N={BLENDERS}
if [ $N -gt 1 ] && command -v nvidia-cuda-mps-control > /dev/null; then  # MPS: a placa atende vários Blenders ao mesmo tempo, em vez de um de cada vez
  export CUDA_MPS_PIPE_DIRECTORY=/tmp/mps CUDA_MPS_LOG_DIRECTORY=/tmp/mps-log; mkdir -p /tmp/mps /tmp/mps-log; echo quit | timeout 10 nvidia-cuda-mps-control > /dev/null 2>&1; nvidia-cuda-mps-control -d; sleep .5
  echo get_server_list | timeout 10 nvidia-cuda-mps-control > /dev/null 2>&1 || unset CUDA_MPS_PIPE_DIRECTORY CUDA_MPS_LOG_DIRECTORY
fi
echo $N > rb/n.txt; nice -n 10 python3 rb/motor/fecha.py > rb/log-fecha.txt 2>&1 & Z=$!
P=""; for k in $(seq 1 $((N-1))); do RB_PARTE=$k/$N {B}/blender -b --factory-startup --python rb/motor/roda.py > rb/log-$k.txt 2>&1 & P="$P $!"; done
RB_PARTE=0/$N {B}/blender -b --factory-startup --python rb/motor/roda.py > rb/log.txt 2>&1; wait $P
echo ok > rb/blenders.txt; wait $Z; echo $? > rb/fim.txt
"""
def pacote(projeto, pedido):
    """filme, tempos da voz, fonte e só os arquivos que o filme cita"""
    import monta; P = R / 'projetos' / projeto; b = io.BytesIO(); txt = (P / 'filme.py').read_text('utf8'); fora = [P, P / 'modelos', R / 'modelos', R]
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED, compresslevel=3) as z:
        for f in ('reelumen.py', 'roda.py', 'firme.py', 'meio.py', 'fecha.py', 'pulo.py'): z.write(M / 'motor' / f, f'motor/{f}')
        z.write(M / 'monta.py', 'motor/monta.py'); z.writestr('pedido.json', json.dumps(pedido)); z.write(monta.FONTE, 'fonte.ttf') if pedido.get('montagem') else None
        for f in ('filme.py', 'palavras.json', 'frases.json'): z.write(P / f, f'projeto/{f}')
        for f in [*(P / 'sim').glob('*.npz'), *(P / 'sim').glob('fogo.py')]: z.write(f, f'projeto/sim/{f.name}')
        for n in sorted(set(re.findall(r'''['"]([^'"\n]+\.(?:glb|blend|png|jpe?g|hdr|exr|svg|ttf|otf))['"]''', txt, re.I))):
            f = next((d / n for d in fora if (d / n).is_file()), None)
            if not f: raise Falha(f'O filme pede {n}, que não existe no projeto nem em modelos/')
            z.write(f, f'arquivos/{n}')
    return b.getvalue()
def olha(filme=True):
    """soma o andamento de todos os Blenders e do acabamento, que roda junto"""
    fim, n = traz(f'{RB}/fim.txt'), int(traz(f'{RB}/n.txt') or 0); L = [traz(f'{RB}/andamento.json' if n == 1 else f'{RB}/andamento-{k}.json') for k in range(n)]; L = [json.loads(x) for x in L if x]
    if not L: return dict(a={}, vivo=fim is None)
    a = dict(L[0], feitos=sum(x['feitos'] for x in L), falta=sum(x['falta'] for x in L) if len(L) == n and all(x['estado'] != 'montando' for x in L) else 0, prontos=[p for x in L for p in x['prontos']], tempo=max(x.get('tempo', 0) for x in L)); f = json.loads(traz(f'{RB}/firme.json') or '{}') if filme else {}; ruim = [x for x in [*L, f] if x.get('estado') == 'erro']
    if ruim: a = dict(a, **{k: ruim[0][k] for k in ('estado', 'erro')})
    elif len(L) < n or any(x['estado'] != 'pronto' for x in L): a['estado'] = next((x['estado'] for x in L if x['estado'] != 'pronto'), 'montando')
    elif filme: a['estado'] = f.get('estado', 'acabamento')
    if filme: a.update(prontos=f.get('prontos', []), montado=f.get('montado', 0), partes=f"{f.get('feitos', 0)} de {f.get('falta', 0)}")
    return dict(a=a, vivo=fim is None)
def desenha(projeto, pedido, destino, o, avisa=lambda *a, **k: None):
    """se o Google derrubar a máquina, liga outra e continua do que já desceu. Devolve o meta.json"""
    ok = False
    try:
        for vez in range(4):
            try: m = _desenha(projeto, pedido, Path(destino), o, avisa); ok = True; return m
            except Caiu as e:
                if vez == 3 or pedido['modo'] != 'filme': raise
                diz(f'{e} Ligando outra e continuando de onde parou.'); C.DONO.unlink(missing_ok=True); C._maq.clear(); pedido['prontos'] = [f.stem for f in Path(destino).glob('*.mp4')]
    finally:
        try: C.fecha(o.desligar and ok) if C.ligada() else None
        except (Falha, subprocess.TimeoutExpired): pass
def _desenha(projeto, pedido, destino, o, avisa):
    filme = pedido['modo'] == 'filme'; desce = ThreadPoolExecutor(3); vindo, trazidos, dito, erros, acab, ini, ult = [], set(), set(), 0, None, None, 0
    avisa(f'Pedindo uma placa {o.placa} ao Google Colab.'); C.liga(o.placa, o.espera, projeto, o.sozinha); t1 = vista = time.time(); C.vigia(RB); b = pacote(projeto, pedido); diz(f'Enviando {len(b) / 1e6:.1f} MB para o Colab...'); avisa(f'Enviando {len(b) / 1e6:.0f} MB para o Colab.')
    C.envia_grande(b, f'{RB}/pacote.zip'); C.comeca('cat /content/rb/pacote.zip.* > /content/rb/pacote.zip; rm -f /content/rb/pacote.zip.*\n' + INICIA, ZERA); cel = C.segura(f'{RB}/fim.txt'); diz(f'Enviado em {time.time() - t1:.0f} s. A máquina está montando a cena (na primeira vez, instala o Blender: 1 a 2 minutos).'); avisa('O Colab está montando a cena no Blender.')
    try:
        while True:
            time.sleep(1.5); C.pulsa(RB)
            try: x = olha(filme); erros = 0
            except (Falha, subprocess.TimeoutExpired) as e:
                erros += 1
                if not C.ligada(): raise Caiu('O Google desligou a máquina.')
                if erros >= 6: raise Falha(f'Perdi o contato com o Colab: {e}')
                time.sleep(8); continue
            a = x['a']
            if a: vista = time.time()
            elif time.time() - vista > 45 and time.time() - t1 > 240:  # sem notícia: arquivo que não existe e máquina que caiu respondem igual
                if not C.ligada(): raise Caiu('O Google desligou a máquina.')
                vista = time.time()
            for l in a.get('avisos', []):
                if l not in dito: dito.add(l); diz('  ' + l)
            if a.get('estado') == 'erro': raise Falha('O filme deu erro:\n' + a['erro'])
            for n in a.get('prontos', []):
                if n not in trazidos: trazidos.add(n); vindo.append(desce.submit(baixa, f'{RB}/firmes/{n}.mp4' if filme else f'{RB}/saida/{n}', destino / (f'{n}.mp4' if filme else n)))
            if a.get('falta') and a.get('estado') == 'desenhando':
                ini = ini or (a['tempo'], a['feitos']); dt = a['tempo'] - ini[0]; v = (a['feitos'] - ini[1]) / dt if dt > 4 else 0; resta = (a['falta'] - a['feitos']) / v if v else None; avisa(f'Desenhando na {o.placa} do Colab, com ray tracing.', a['feitos'], a['falta'], v, resta)
                if v and time.time() - ult > 15: ult = time.time(); diz(f"  {a['feitos']}/{a['falta']} quadros | {v:.1f} por segundo | falta {resta / 60:.1f} min | termina às {time.strftime('%H:%M', time.localtime(time.time() + resta))}")
            if a.get('estado') == 'acabamento' and a['partes'] != acab: acab = a['partes']; diz(f'  acabamento: {acab} partes'); avisa(f'Desenho pronto. Acabamento: {acab} partes.')
            if a.get('estado') == 'pronto': break
            if not x['vivo']: raise Falha('O trabalho parou sozinho:\n' + ''.join((traz(f'{RB}/{f}') or b'').decode('utf8', 'replace')[-n:] for f, n in (('log-fecha.txt', 700), ('log.txt', 1500))))
        (destino / 'mudo.mp4').unlink(missing_ok=True); filme and x['a'].get('montado') and baixa(f'{RB}/mudo.mp4', destino / 'mudo.mp4')
        [v.result() for v in vindo]; baixa(f'{RB}/firmes/meta.json' if filme else f'{RB}/saida/meta.json', destino / 'meta.json')
        if pedido.get('blend'): baixa(f'{RB}/saida/filme.blend', destino / 'filme.blend')
        diz(f'{o.placa}: trabalho de {time.time() - t1:.0f} s, com envio e preparo.'); return json.loads((destino / 'meta.json').read_text('utf8'))
    finally: cel.kill(); desce.shutdown(wait=True, cancel_futures=True)
