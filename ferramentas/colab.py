"""Google Colab pelo terminal: liga uma máquina com placa de vídeo, manda arquivos, acompanha e desliga. É a base dos dois motores.
  python ferramentas/colab.py situacao      máquinas ligadas agora
  python ferramentas/colab.py desligar      desliga a máquina do Reelumen   (--todas desliga todas as da conta)
Precisa da CLI oficial do Google: python -m pip install google-colab-cli. O login é feito pela pessoa, uma vez: colab sessions"""
import base64, datetime, json, os, re, shutil, subprocess, sys, sysconfig, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
R = Path(__file__).resolve().parents[1]; SESSAO = 'reelumen'; DONO = R / '.maquina'  # de qual projeto é a máquina ligada
JANELA = dict(creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
class Falha(Exception): pass
class Caiu(Falha): pass  # o Google tirou a máquina
def diz(*x): print(*x, flush=True)
def cli():
    exe = 'colab.exe' if os.name == 'nt' else 'colab'
    for c in (os.environ.get('REELUMEN_COLAB'), shutil.which('colab'), Path(sysconfig.get_path('scripts')) / exe):
        if c and Path(c).exists(): return str(c)
    raise Falha('Falta o programa do Google Colab. Rode: python -m pip install google-colab-cli\nDepois entre na sua conta, uma vez só: colab sessions')
def colab(*a, entrada=None, limite=300, falha=True):
    r = subprocess.run([cli(), *map(str, a)], input=entrada or '', capture_output=True, text=True, encoding='utf8', errors='replace', timeout=limite, env={**os.environ, 'PYTHONUTF8': '1', 'NO_COLOR': '1', 'COLAB_CLI_ASSIGN_RETRIES': '0', 'COLUMNS': '200'}, **JANELA); s = r.stdout + r.stderr
    if r.returncode and falha: raise Falha(re.sub(r'(token=|Bearer )\S+', r'\1***', s.strip())[-900:])
    return r.returncode, s
def sessoes(): return re.findall(r'^\[([^\]]+)\].*?Hardware: (\S+)', colab('sessions')[1], re.M)
def comum():
    """a máquina ligada é a T4 de 2 processadores? Nela o preparo de cada quadro segura a placa"""
    return bool(re.search(rf'^\[{SESSAO}\].*Hardware: T4\b.*Shape: Standard', colab('sessions')[1], re.M))
def unidades():
    """(saldo, gasto por hora) em unidades do Colab, ou None"""
    try: s = colab('usage', limite=60)[1]; return float(re.search(r'balance: ([\d.]+)', s)[1]), float(re.search(r'rate: ([\d.]+)', s)[1])
    except (Falha, subprocess.TimeoutExpired, TypeError, ValueError): return None
def ligada(): return dict(sessoes()).get(SESSAO)
def desliga():
    if ligada(): colab('stop', '-s', SESSAO); diz('Colab desligado.')
    DONO.unlink(missing_ok=True); _maq.clear()
TODAS = '''
from colab_cli.common import state
import sys; from contextlib import redirect_stdout
with redirect_stdout(sys.stderr):
    nomes = {s.endpoint: n for n, s in state.store.list().items()}; r = []
    for a in state.client.list_assignments(): state.client.unassign(a.endpoint); r.append(nomes.get(a.endpoint, 'sem nome'))
    for n in nomes.values(): state.store.remove(n)
print(' '.join(r))'''
def encerra_todas():
    """desliga tudo o que estiver ligado na conta, até o que foi aberto pelo navegador"""
    c = Path(cli()); p = next((x for x in (c.with_name('python.exe'), c.parent.parent / 'python.exe', c.with_name('python')) if x.exists()), Path(sys.executable))
    r = subprocess.run([str(p), '-X', 'utf8', '-c', TODAS], capture_output=True, text=True, encoding='utf8', timeout=120, cwd=str(R / 'ferramentas' / 'nuvem'), **JANELA); DONO.unlink(missing_ok=True); _maq.clear()
    diz(('Máquinas que estavam ligadas e foram encerradas: ' + r.stdout.strip() if r.stdout.strip() else 'Nenhuma máquina estava ligada.') if not r.returncode else 'ATENÇÃO: não consegui ver as máquinas ligadas: ' + r.stderr[-300:])
def liga(placa='L4', minutos=15, projeto='', sozinha=False):
    """o Google responde "sem vaga" com frequência: pede de novo, avisando, até conseguir ou passar do prazo. sozinha: antes, encerra tudo o que estiver ligado na conta"""
    p = ligada(); dela = DONO.read_text('utf8') if DONO.exists() else None
    if p and p == placa and (dela == projeto or not sozinha): DONO.write_text(projeto, 'utf8'); diz(f'Usando a {p} que já estava ligada.' + (' É a T4 comum, com 2 processadores. Para trocar pela High-RAM, mais rápida: node reelumen.mjs desligar' if p == 'T4' and comum() else '')); return p
    if sozinha: encerra_todas()
    elif p: desliga()
    fim, n, mais = time.time() + minutos * 60, 0, True
    while True:
        n += 1; t = time.time(); alta = placa == 'T4' and mais  # T4 High-RAM: 8 processadores em vez de 2, e vários Blenders juntos
        diz(f"Pedindo uma {placa}{' High-RAM' if alta else ''} ao Google (tentativa {n})..."); c, s = colab('new', '-s', SESSAO, '--gpu', placa, *(['--high-mem'] if alta else []), limite=900, falha=False)
        if not c: DONO.write_text(projeto, 'utf8'); _maq.clear(); diz(f'Ligou em {time.time() - t:.0f} s.'); return placa
        vaga = re.search(r'50[234]|Unavailable|timed? ?out', s, re.I)
        if alta and (not vaga or n >= 3): mais = False; diz('  a T4 High-RAM não veio (pede Colab Pro ou Pro+, e às vezes falta vaga). Pedindo a comum, mais lenta.'); continue
        if not vaga: raise Falha(re.sub(r'(token=|Bearer )\S+', r'\1***', s.strip())[-700:])
        if time.time() > fim: raise Falha(f'O Google está sem {placa} há {minutos} minutos. Tente mais tarde ou peça outra placa: --placa T4')
        diz('  sem vaga agora; tentando de novo'); time.sleep(5)
# ---------- fala direto com a máquina, sem abrir a CLI a cada pergunta ----------
_maq = {}
def maquina(nova=False):
    """endereço e senha temporária da máquina, que a CLI guarda e renova. Nunca são mostrados"""
    le = lambda: json.loads((Path.home() / '.config/colab-cli/sessions.json').read_text('utf8')).get(SESSAO)
    if nova or not _maq:
        if nova: colab('status', '-s', SESSAO, falha=False)
        m = le()
        if not m: raise Falha('A máquina do Colab não está mais ligada')
        _maq.clear(); _maq.update(m)
    v = _maq.get('token_expires_at')
    if not nova and v and (datetime.datetime.fromisoformat(v.replace('Z', '+00:00')) - datetime.datetime.now(datetime.timezone.utc)).total_seconds() < 240: return maquina(True)
    return _maq
def http(caminho, corpo=None, limite=300):
    for vez in range(4):
        m = maquina(); u = f"{m['url'].rstrip('/')}/api/contents/{urllib.parse.quote(caminho.strip('/'))}?authuser=0" + ('' if corpo else '&content=1'); q = urllib.request.Request(u, json.dumps(corpo).encode() if corpo else None, {'X-Colab-Runtime-Proxy-Token': m['token'], 'Content-Type': 'application/json'}, method='PUT' if corpo else 'GET')
        try:
            with urllib.request.urlopen(q, timeout=limite) as r: return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 404 and not corpo: return None
            if e.code in (401, 403): maquina(True)
            erro = f'HTTP {e.code}'
        except (OSError, ValueError) as e: erro = type(e).__name__
        time.sleep(1 + vez * 2)
    raise Falha(f'o Colab não respondeu ({erro})')
def envia(dados, remoto): http(remoto, dict(name=remoto.split('/')[-1], path=remoto, type='file', format='base64', content=base64.b64encode(dados).decode(), chunk=1), 1800)
def envia_grande(dados, remoto, pedaco=12_000_000):
    """em pedaços .000, .001..., quatro por vez; quem recebe junta com: cat remoto.* > remoto"""
    P = [dados[i:i + pedaco] for i in range(0, max(1, len(dados)), pedaco)]
    with ThreadPoolExecutor(4) as t: list(t.map(lambda x: envia(x[1], f'{remoto}.{x[0]:03}'), enumerate(P)))
    return len(P)
def traz(remoto):
    j = http(remoto, limite=1800)
    if j is None: return None
    c = j.get('content') or ''; return base64.b64decode(c) if j.get('format') == 'base64' else (json.dumps(c) if j.get('format') == 'json' else str(c)).encode()
def baixa(remoto, local):
    b = traz(remoto)
    if b is None: raise Falha(f'o Colab não tem {remoto}')
    t = Path(str(local) + '.tmp'); t.parent.mkdir(parents=True, exist_ok=True); t.write_bytes(b); t.replace(local)
def py(codigo, espera=15, vezes=8):
    """roda um Python curto. A CLI às vezes manda cedo demais e fica muda: por isso o prazo curto e a repetição"""
    for _ in range(vezes):
        try: return colab('exec', '-s', SESSAO, '--timeout', espera, entrada=codigo, limite=espera + 12)[1]
        except (Falha, subprocess.TimeoutExpired) as e: erro = str(e); diz('  a máquina ainda está acordando...')
    raise Falha('O Colab ligou, mas não respondeu: ' + erro[-300:])
ORD = '/content/ordens'
VIGIA = '''cd /content/ordens; while true; do date +%s > vivo.tmp; mv vivo.tmp vivo; n=$(cat ordem 2>/dev/null); if [ -n "$n" ] && [ "$n" != "$(cat vez 2>/dev/null)" ]; then pkill -9 -f "^bash inicia.sh"; bash zera.sh; printf %s "$n" > vez; setsid bash inicia.sh < /dev/null > /dev/null 2>&1 & fi; sleep .5; done'''
def vigia(*pastas):
    """deixa na máquina um vigia à espera de ordens: depois dele, nada mais passa pela CLI, que é lenta. Cria também as pastas do motor"""
    v = traz(f'{ORD}/vivo')
    if v and abs(time.time() - float(v)) < 20:
        for p in pastas:
            if traz(f'{p}/.pasta') is None: http(p, dict(name=p.split('/')[-1], path=p, type='directory')); envia(b'ok', f'{p}/.pasta')
        return
    py(f'''
def _v():
    import os, subprocess
    for p in {[ORD, *pastas]!r}: os.makedirs(p, exist_ok=True); open(p + '/.pasta', 'w').write('ok')
    subprocess.run(['pkill', '-9', '-f', 'vigia_reelume[n]']); subprocess.Popen(['bash', '-c', {VIGIA!r}, 'vigia_reelumen'], start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
_v()
''')
def comeca(inicia, zera):
    """zera.sh limpa o que sobrou da vez anterior; inicia.sh é o trabalho. Só volta quando a máquina aceitou, então nada velho é lido depois"""
    n = str(time.time()); envia(inicia.encode(), f'{ORD}/inicia.sh'); envia(zera.encode(), f'{ORD}/zera.sh'); envia(n.encode(), f'{ORD}/ordem')
    if not any(traz(f'{ORD}/vez') == n.encode() or time.sleep(.7) for _ in range(40)): raise Falha('A máquina não aceitou o trabalho')
_pulso = {}
def pulsa(pasta):
    """avisa a máquina, a cada 30 s, que o PC continua esperando por ela"""
    if time.time() - _pulso.get(pasta, 0) < 30: return
    _pulso[pasta] = time.time()
    try: envia(str(time.time()).encode(), f'{pasta}/pulso')
    except Falha: pass
def segura(fim):
    """o trabalho vira uma célula em execução, que termina quando o arquivo fim aparece. Sem isso o Colab acha que a máquina está parada e a desliga em uns 20 minutos.
    Se o PC sumir por 10 minutos (pausado, fechado ou sem luz), a própria máquina se desliga, para não gastar unidades à toa"""
    pulso = fim.rsplit('/', 1)[0] + '/pulso'; _pulso.clear(); pulsa(pulso.rsplit('/', 1)[0])
    p = subprocess.Popen([cli(), 'exec', '-s', SESSAO, '--timeout', '36000'], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, 'PYTHONUTF8': '1'}, **JANELA)
    p.stdin.write(f"""
import os, time
_ini = time.time()
while not os.path.exists({fim!r}):
    time.sleep(3); _p = os.path.getmtime({pulso!r}) if os.path.exists({pulso!r}) else _ini
    if time.time() - max(_p, _ini) > 600:
        from google.colab import runtime; runtime.unassign(); break
""".encode()); p.stdin.close(); return p
def fecha(desligar):
    if not desligar: diz('A máquina do Colab continua ligada, gastando unidades. Para desligar: node reelumen.mjs desligar') if _maq else None; return
    for _ in range(3):
        try: desliga(); return
        except Exception as e: diz(f'ATENÇÃO: não consegui desligar o Colab ({e}). Rode: node reelumen.mjs desligar'); time.sleep(5)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    try:
        if 'desligar' in sys.argv: encerra_todas() if '--todas' in sys.argv else desliga() if ligada() else diz('Nenhuma máquina do Reelumen está ligada.')
        else: S = sessoes(); diz('\n'.join(f'{n}: {p} ligada, gastando unidades' + (f' (projeto {DONO.read_text("utf8")})' if n == SESSAO and DONO.exists() else '') for n, p in S) or 'Nenhuma máquina do Colab ligada.')
    except (Falha, subprocess.TimeoutExpired) as e: sys.exit(str(e))
