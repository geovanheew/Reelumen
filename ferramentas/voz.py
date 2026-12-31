"""python ferramentas/voz.py <projeto> [--canal id] [--provedor edge] [--voz nome] [--ritmo +6%] [--pausa 0.48] : grava a narração, frase a frase.
  --sem-voz              não grava nada: calcula os tempos pelo tamanho das palavras, para as cenas e a legenda
  --listar [--json]      mostra as vozes disponíveis no idioma do canal
  --mostra               só escreve como cada frase vai ser falada, sem gravar (siglas, números, palavras de fora)
  --gasta                grava mesmo passando do limite de créditos do vídeo. Só quando o criador pedir
  --aceita               grava mesmo com palavra duvidosa. O normal é resolver em pronuncia.json
  --amostra ["frase"]    grava uma frase em amostras/, para ouvir antes de escolher (--reusa: não grava de novo se já existir)
A voz vem de canais/<id>/canal.json; quem chama (reelumen.mjs e o site) diz qual é o canal. Cada provedor é uma função fala_*(texto, mp3) que devolve [[palavra, início, fim], ...].
Frase já gravada com a mesma voz é reaproveitada de trabalho/voz/: refazer uma frase não cobra as outras de novo."""
import argparse, asyncio, hashlib, json, os, re, subprocess, sys, tempfile, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent)); import pronuncia as PR, eleven as EL
R = Path(__file__).resolve().parents[1]; CAT = {v['id']: v for v in json.loads((R / 'guias/catalogo.json').read_text('utf8'))['vozes']}
a = argparse.ArgumentParser(); a.add_argument('filme', nargs='?'); a.add_argument('--canal'); a.add_argument('--json', action='store_true'); a.add_argument('--reusa', action='store_true'); a.add_argument('--provedor', choices=list(CAT)); a.add_argument('--voz'); a.add_argument('--modelo'); a.add_argument('--ritmo'); a.add_argument('--pausa', type=float); a.add_argument('--inicio', type=float, default=.12)
a.add_argument('--mostra', action='store_true'); a.add_argument('--aceita', action='store_true'); a.add_argument('--gasta', action='store_true'); a.add_argument('--sem-voz', action='store_true'); a.add_argument('--listar', action='store_true'); a.add_argument('--amostra', nargs='?', const='Esta é a voz do seu canal. Gostou do jeito que ela fala?'); o = a.parse_args()
if o.canal and not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,40}', o.canal): sys.exit('canal inválido')
try: canal = json.loads((R / 'canais' / o.canal / 'canal.json').read_text('utf-8-sig')) if o.canal else {}
except FileNotFoundError: sys.exit(f'Não existe o canal {o.canal}')
except ValueError as e: sys.exit(f'canal.json tem erro de escrita: {e}')
C = canal.get('voz') or {}; IDIOMA = canal.get('idioma') or 'pt-BR'; prov = o.provedor or C.get('provedor') or 'edge'
if prov not in CAT: sys.exit(f'Voz desconhecida em canal.json: {prov}. Use: {", ".join(CAT)}')
mesmo = prov == C.get('provedor')  # trocou de provedor na linha de comando? a voz do canal não serve para ele
VOZ = o.voz or (C.get('voz') if mesmo else None) or CAT[prov]['padrao']; MODELO = o.modelo or (C.get('modelo') if mesmo else None) or CAT[prov].get('modelo', '')
ritmo = o.ritmo or C.get('ritmo') or '+6%'; pausa = o.pausa if o.pausa is not None else C.get('pausa', .48)
if not re.fullmatch(r'[+-]\d{1,2}%', ritmo): sys.exit(f'ritmo inválido: {ritmo}. Use algo como +6% ou -5%')
VEL = 1 + int(ritmo[:-1]) / 100; EM_BLOCO = prov == 'elevenlabs' and EL.serve(MODELO); JEITO = C['jeito'] if 'jeito' in C else 'slowly' if VEL <= 1.08 else ''; FIRMEZA = float(C.get('firmeza', .5)); LIMITE = C.get('limite') or CAT[prov].get('limite') or 0; preco = lambda n: int(np.ceil(n * CAT[prov].get('letra', {}).get(MODELO, CAT[prov].get('letra', {}).get('', 1))))
def pronuncia(frases, pasta=None):
    """[grupos falados de cada frase]. Palavra que a voz pode errar para tudo aqui, antes de gravar (ferramentas/pronuncia.py)"""
    if prov == 'minha-voz': return [[(1, k) for k in x.split()] for x in frases]
    pt = IDIOMA.lower().startswith('pt')
    try: dic = PR.dicionario(*([R / 'guias/pronuncia.json'] if pt else []), *([R / 'canais' / o.canal / 'pronuncia.json'] if o.canal else []), *([pasta / 'pronuncia.json'] if pasta else []))
    except ValueError as e: sys.exit(str(e))
    r = [PR.prepara(x, dic, pt) for x in frases]; duv = [(i + 1, *d) for i, (_, D, _) in enumerate(r) for d in D]
    for i, (_, _, av) in enumerate(r): [print(f'confira a frase {i + 1}: "{p}" pode ser {q}') for p, q in av]
    if duv and not o.aceita:
        onde = f'canais/{o.canal}/pronuncia.json' if o.canal else 'projetos/<nome>/pronuncia.json'
        sys.exit('PAREI ANTES DE GRAVAR: não sei como falar estas palavras.\n' + '\n'.join(f'  frase {i}: {p} ({q})' for i, p, q in duv) + f'\nEscreva em {onde} como se fala, por exemplo {{ "{duv[0][1]}": "..." }}, ou "=" se a voz já fala certo.')
    return [g for g, _, _ in r]

def chave(n):
    """lê do ambiente ou do .env. O valor nunca é impresso."""
    if os.environ.get(n): return os.environ[n]
    f = R / '.env'
    for l in f.read_text('utf-8-sig').splitlines() if f.exists() else []:
        k, _, v = l.partition('=')
        if k.strip() == n and v.strip(): return v.strip().strip('"\'')
    sys.exit(f'Falta a chave {n}. Copie .env.exemplo como .env e preencha nele. Não cole a chave no chat.')
def pede(url, cab, corpo=None):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=corpo, headers={'User-Agent': 'reelumen', **cab}), timeout=120) as r: return r.read()
    except urllib.error.HTTPError as e:
        dica = {401: 'a chave não foi aceita', 402: 'o plano não permite ou acabaram os créditos', 403: 'o plano não permite esta voz', 404: 'voz não encontrada', 429: 'limite de uso atingido'}.get(e.code, 'pedido recusado')
        sys.exit(f'{CAT[prov]["nome"]}: {dica} (erro {e.code}). {e.read().decode("utf8", "replace")[:300]}')
    except urllib.error.URLError as e: sys.exit(f'{CAT[prov]["nome"]}: sem conexão ({e.reason})')

# ---------- tempos ----------
peso = lambda k: len(k) + 2 * sum(c.isdigit() for c in k)
def parte(x):  # "150 metros" chega como um bloco só: divide pelo tamanho de cada palavra
    q = x[0].split(); n = [len(k) + 3 * k.isdigit() * 2 for k in q]; r, a = [], x[1]
    for k, m in zip(q, n): b = a + (x[2] - x[1]) * m / sum(n); r.append([k, a, b]); a = b
    return r
def estima(tx, mp3):
    """para vozes que não informam o tempo das palavras: reparte só o trecho com som, pulando os silêncios, pelo tamanho de cada palavra"""
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp3), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32); j = 160
    if len(x) < j * 5: sys.exit(f'Áudio vazio para a frase: {tx}')
    e = np.sqrt((x[:len(x) // j * j].reshape(-1, j) ** 2).mean(1)); v = e > max(e.max() * .04, 1e-4)
    if not v.any(): sys.exit(f'Só há silêncio na gravação da frase: {tx}')
    i = np.flatnonzero(v); buraco = np.flatnonzero(np.diff(i) > 1)
    for k in buraco:
        if i[k + 1] - i[k] < 12: v[i[k]:i[k + 1]] = True  # silêncio curto faz parte da fala
    q = np.flatnonzero(v); s = np.r_[0, np.cumsum([peso(k) for k in tx.split()])]; s = s / s[-1] * (len(q) - 1)
    return [[k, float(q[int(round(s[n]))]) * j / 16000, float(q[int(round(s[n + 1]))] + 1) * j / 16000] for n, k in enumerate(tx.split())]

# ---------- provedores ----------
def fala_edge(tx, mp3):
    try: import edge_tts
    except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r requirements.txt')
    au, w = b'', []
    async def vai():
        nonlocal au
        async for c in edge_tts.Communicate(tx, VOZ, rate=ritmo, boundary='WordBoundary').stream():
            if c['type'] == 'audio': au += c['data']
            elif c['type'] == 'WordBoundary': w.append([c['text'], c['offset'] / 1e7, (c['offset'] + c['duration']) / 1e7])
    try: asyncio.run(vai())
    except Exception as e: sys.exit(f'A voz do Edge não respondeu ({type(e).__name__}: {str(e)[:160]}). Confira a internet e o nome da voz ({VOZ}).')
    mp3.write_bytes(au); return [y for x in w for y in parte(x)] or estima(tx, mp3)
def fala_elevenlabs(tx, mp3):
    import base64
    if not VOZ: sys.exit('Escolha uma voz: node reelumen.mjs vozes elevenlabs')
    if EM_BLOCO: cru = mp3.with_name(mp3.stem + '-inteiro.mp3'); em_bloco([tx], [EL.dirige(tx, base=JEITO)], cru); r = separa([tx], cru, [mp3])[0]; return r['palavras']
    j = json.loads(pede(f'https://api.elevenlabs.io/v1/text-to-speech/{urllib.parse.quote(VOZ, safe="")}/with-timestamps?output_format=mp3_44100_128', {'xi-api-key': chave('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json'},
        json.dumps(dict(text=tx, model_id=MODELO, voice_settings=dict(speed=round(min(1.2, max(.7, VEL)), 2)))).encode()))
    mp3.write_bytes(base64.b64decode(j['audio_base64'])); al = j.get('alignment'); w = []
    if not al: return estima(tx, mp3)
    novo = True
    for c, x, y in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if c.isspace(): novo = True
        elif novo: w.append([c, x, y]); novo = False
        else: w[-1][0] += c; w[-1][2] = y
    return w or estima(tx, mp3)
def em_bloco(falas, ditas, cru):
    try: EL.grava(chave('ELEVENLABS_API_KEY'), VOZ, MODELO, IDIOMA.split('-')[0].lower(), '\n\n'.join(ditas), cru, FIRMEZA)
    except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r requirements.txt')
    except Exception as e: sys.exit(f'ElevenLabs não gravou ({type(e).__name__}: {str(e)[:260]}). Não vou tentar de novo sozinho, para não gastar crédito.')
def separa(falas, cru, saidas):
    W = EL.palavras(falas, json.loads(cru.with_suffix('.letras.json').read_text('utf8')))
    if not W: w = estima(' '.join(falas), cru); W = []; [(W.append(w[:len(f.split())]), w.__delitem__(slice(0, len(f.split())))) for f in falas]  # veio sem tempos: calcula pelo som
    return EL.separa(cru, W, saidas, VEL)
def fala_azure(tx, mp3):
    reg = chave('AZURE_SPEECH_REGION')
    if not re.fullmatch(r'[a-z0-9]+', reg): sys.exit('AZURE_SPEECH_REGION deve ser só o nome da região, como brazilsouth')
    ssml = f"<speak version='1.0' xml:lang={quoteattr(IDIOMA)}><voice name={quoteattr(VOZ)}><prosody rate='{ritmo}'>{escape(tx)}</prosody></voice></speak>"
    mp3.write_bytes(pede(f'https://{reg}.tts.speech.microsoft.com/cognitiveservices/v1', {'Ocp-Apim-Subscription-Key': chave('AZURE_SPEECH_KEY'), 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-160kbitrate-mono-mp3'}, ssml.encode())); return estima(tx, mp3)
_piper = None
def fala_piper(tx, mp3):
    global _piper; import wave
    try: from piper_tts import PiperVoice, SynthesisConfig
    except ImportError: sys.exit('Falta o Piper. Rode: python -m pip install piper-tts')
    d = R / 'vozes' / 'piper'; m = d / f'{VOZ}.onnx'
    if not m.exists():
        d.mkdir(parents=True, exist_ok=True); print(f'Baixando a voz {VOZ} (só na primeira vez)...', flush=True)
        if subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', VOZ, '--data-dir', str(d)]).returncode or not m.exists(): sys.exit(f'Não consegui baixar a voz {VOZ}. Veja os nomes com: node reelumen.mjs vozes piper')
    _piper = _piper or PiperVoice.load(str(m)); w = mp3.with_suffix('.wav')
    with wave.open(str(w), 'wb') as f: _piper.synthesize_wav(tx, f, syn_config=SynthesisConfig(length_scale=1 / VEL))
    converte(w, mp3); w.unlink(); return estima(tx, mp3)
def converte(de, para): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(de), '-ac', '1', '-ar', '48000', '-b:a', '192k', str(para)], check=True)
def gravacao(i): return next((f for x in ('wav', 'mp3', 'm4a', 'ogg', 'flac', 'opus') for f in [P / 'voz' / f'{i + 1}.{x}'] if f.exists()), None)
def grava_frase(tx, mp3, i=0):
    if prov == 'minha-voz': converte(gravacao(i), mp3); return estima(tx, mp3)
    return {'edge': fala_edge, 'elevenlabs': fala_elevenlabs, 'azure': fala_azure, 'piper': fala_piper}[prov](tx, mp3)

# ---------- listar e ouvir ----------
def vozes():
    """[[nome, explicação], ...] das vozes do provedor no idioma do canal"""
    l = IDIOMA.split('-')[0].lower()
    if prov == 'edge':
        try: import edge_tts; todas = asyncio.run(edge_tts.list_voices())
        except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r requirements.txt')
        except Exception as e: sys.exit(f'O Edge não respondeu ({type(e).__name__}). Confira a internet.')
        return [[v['ShortName'], 'voz de homem' if v['Gender'] == 'Male' else 'voz de mulher'] for v in todas if v['Locale'].lower().startswith(l)]
    if prov == 'elevenlabs':
        t, r = '', []
        while t is not None:
            j = json.loads(pede('https://api.elevenlabs.io/v2/voices?page_size=100' + (f'&next_page_token={urllib.parse.quote(t)}' if t else ''), {'xi-api-key': chave('ELEVENLABS_API_KEY')}))
            r += [[v['voice_id'], f"{v['name']} ({', '.join(str(x) for x in (v.get('labels') or {}).values())})"] for v in j['voices']]; t = j.get('next_page_token') if j.get('has_more') else None
        return r
    if prov == 'azure': return [['pt-BR-AntonioNeural', 'voz de homem'], ['pt-BR-FranciscaNeural', 'voz de mulher']]
    if prov == 'piper':
        r = subprocess.run([sys.executable, '-m', 'piper_tts.download_voices'], capture_output=True, text=True, encoding='utf8', errors='replace', env={**os.environ, 'PYTHONIOENCODING': 'utf8'})
        if r.returncode: sys.exit('Falta o Piper. Rode: python -m pip install piper-tts')
        return [[x.strip(), ''] for x in r.stdout.splitlines() if x.lower().startswith(l + '_')]
    return []
def listar():
    L = vozes()
    if o.json: print(json.dumps(L, ensure_ascii=False)); return
    print(f'{CAT[prov]["nome"]} | {CAT[prov]["preco"]}\n{CAT[prov]["nota"]}\n'); [print(f'  {n:42} {d}') for n, d in L]
    if prov == 'azure': print('\nLista completa: https://learn.microsoft.com/azure/ai-services/speech-service/language-support')
    if prov == 'minha-voz': print('  Grave um arquivo por frase em projetos/<nome>/voz/: 1.wav, 2.wav, 3.wav...\n  Aceita wav, mp3, m4a, ogg, flac e opus.')
if o.listar: listar(); sys.exit()
if o.amostra:
    if prov == 'minha-voz': sys.exit('Com a sua própria voz não há amostra: é só gravar.')
    d = R / 'amostras'; d.mkdir(exist_ok=True); f = d / (re.sub(r'[^\w-]', '_', f'{prov}-{VOZ}-{ritmo}') + '.mp3'); o.reusa and f.exists() or grava_frase(PR.falado(pronuncia([o.amostra])[0]), f); print(f'Ouça: {f.relative_to(R).as_posix()}'); sys.exit()

# ---------- narração do projeto ----------
if not o.filme: a.error('diga o projeto')
P = R / 'projetos' / o.filme; L = [x.strip() for x in (P / 'narracao.txt').read_text('utf-8-sig').splitlines() if x.strip()]
if not L: sys.exit('narracao.txt está vazio: escreva uma frase por linha')
def grava(frases, pal):
    for n, x in (('frases', frases), ('palavras', pal)): (P / f'{n}.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), 'utf8')
if o.sem_voz:
    t, frases, pal = o.inicio, [], []
    for i, tx in enumerate(L):
        ini = t
        for k in tx.split(): d = .06 + .055 * peso(k); pal.append(dict(palavra=k, inicio=round(t, 3), fim=round(t + d, 3))); t += d
        frases.append(dict(indice=i + 1, frase=tx, inicio=round(ini, 3), fim=round(t, 3))); t += pausa
    m = P / 'narracao.mp3'
    if m.exists(): (P / 'trabalho').mkdir(exist_ok=True); m.replace(P / 'trabalho' / 'narracao-anterior.mp3')  # gravação antiga tem outros tempos
    grava(frases, pal); print(f'{t - pausa:.2f}s sem voz'); [print(f['inicio'], f['fim'], f['frase']) for f in frases]; sys.exit()
FG = pronuncia(L, P); G = P / 'trabalho' / 'voz'; ident = lambda x: hashlib.sha1(json.dumps(x).encode()).hexdigest()[:16]
if EM_BLOCO:  # direcao.json: {"3": "teasing"} é o jeito de falar a frase 3, em inglês; não é lido em voz alta
    FALA = [PR.falado(g) for g in FG]; DIR = json.loads((P / 'direcao.json').read_text('utf-8-sig')) if (P / 'direcao.json').exists() else {}; DITA = [EL.dirige(f, str(DIR.get(str(i + 1), '')), JEITO) for i, f in enumerate(FALA)]
    BL = [(i, j, G / f"bloco-{ident([VOZ, MODELO, IDIOMA, DITA[i:j]] + ([FIRMEZA] if FIRMEZA != .5 else []))}.mp3") for i, j in EL.blocos(FALA)]; falta = [b for b in BL if not (b[2].exists() and b[2].with_suffix('.letras.json').exists())]; CUSTO = preco(sum(len('\n\n'.join(DITA[i:j])) for i, j, _ in falta))
if o.mostra:
    if EM_BLOCO: print(f'Gravar agora gasta cerca de {CUSTO} créditos ({len(BL) - len(falta)} de {len(BL)} blocos já gravados).')
    for i, (tx, g) in enumerate(zip(L, FG)): f = PR.falado(g); print(f'{i + 1:3} {tx}' + (f'\n    fala: {f}' if f != ' '.join(tx.split()) else ''))
    sys.exit()
if prov == 'minha-voz' and (falta := [i + 1 for i in range(len(L)) if not gravacao(i)]): sys.exit(f'Faltam gravações em projetos/{o.filme}/voz/ para as frases: {", ".join(map(str, falta))} (exemplo: {falta[0]}.wav)')
def no_site(texto):  # a página Produção mostra; falhar aqui nunca para a gravação
    f = P / 'trabalho' / 'andamento.json'
    if os.environ.get('REELUMEN_ANDAMENTO') != '1': return
    try: j = json.loads(f.read_text('utf8')); j['detalhe'] = texto; n = f.with_suffix('.json.tmp'); n.write_text(json.dumps(j), 'utf8'); os.replace(n, f)
    except (OSError, ValueError): pass
G.mkdir(parents=True, exist_ok=True); A, W, novas, LIM = [], [], 0, {}
if EM_BLOCO:
    if not VOZ: sys.exit('Escolha uma voz: node reelumen.mjs vozes elevenlabs')
    gj = G / 'gasto.json'; gasto = json.loads(gj.read_text('utf8')) if gj.exists() else 0
    if falta:
        s = EL.saldo(chave('ELEVENLABS_API_KEY')); print(f'Vai gastar cerca de {CUSTO} créditos ({MODELO}).' + (f' Restam {s[1] - s[0]} de {s[1]} neste mês.' if s else ''), flush=True)
        if s and s[1] - s[0] < CUSTO: sys.exit('PAREI ANTES DE GASTAR: não há créditos para a narração inteira.')
        if LIMITE and gasto + CUSTO > LIMITE and not o.gasta: sys.exit(f'PAREI ANTES DE GASTAR: este vídeo já usou cerca de {gasto} créditos e o limite é {LIMITE}. Pergunte ao criador; se ele aceitar, rode com --gasta.')
    for q, (i, j, cru) in enumerate(falta): no_site(f'Gravando o bloco {q + 1} de {len(falta)}: frases {i + 1} a {j}, de {len(L)}.'); em_bloco(FALA[i:j], DITA[i:j], cru); gasto += preco(len('\n\n'.join(DITA[i:j]))); gj.write_text(str(gasto), 'utf8'); novas += j - i
    no_site('Separando as frases, tirando eco e ruído e igualando o volume. Isto não gasta crédito.')
    for i, j, cru in BL:
        w = EL.palavras(FALA[i:j], json.loads(cru.with_suffix('.letras.json').read_text('utf8')))
        for n in EL.sussurros(cru, w) if w else []: print(f'frase {i + n + 1}: saiu sussurrada. Ouça antes de mandar')
        sai = [G / f'{cru.stem[6:]}-{k + 1}.wav' for k in range(i, j)]
        for k, (f, r) in enumerate(zip(sai, separa(FALA[i:j], cru, sai))): A.append(f); W.append(r['palavras']); LIM[i + k] = (0, r['dura']); print(f"frase {i + k + 1}: {r['ritmo']} sílabas por segundo") if r['ritmo'] > 6.8 * VEL else 0
for i, tx in enumerate([] if EM_BLOCO else (PR.falado(g) for g in FG)):  # aqui tx é o texto falado
    marca = [prov, VOZ, MODELO, ritmo, IDIOMA, tx] + ([hashlib.sha1(gravacao(i).read_bytes()).hexdigest()] if prov == 'minha-voz' else [])
    m = G / (ident(marca) + '.mp3'); j = m.with_suffix('.json')
    if not (m.exists() and j.exists()): no_site(f'Gravando a frase {i + 1} de {len(L)}.'); w = grava_frase(tx, m, i); j.write_text(json.dumps(w), 'utf8'); novas += 1
    A.append(m); W.append(json.loads(j.read_text('utf8')))
W = [PR.tempos(tx, g, w) for tx, g, w in zip(L, FG, W)]; t = o.inicio; frases, pal, ent, fil = [], [], [], []
for i, (tx, w) in enumerate(zip(L, W)):
    a0, z0 = LIM.get(i) or (max(0, w[0][1] - .06), w[-1][2] + .16); d = z0 - a0; toks = tx.split(); ini = t
    for k, (p, x, y) in enumerate(w): pal.append(dict(palavra=toks[k] if len(toks) == len(w) else p, inicio=round(t + x - a0, 3), fim=round(t + y - a0, 3)))
    if len(toks) != len(w): print('aviso: palavras diferentes', toks, [x[0] for x in w])
    frases.append(dict(indice=i + 1, frase=tx, inicio=round(ini, 3), fim=round(ini + d, 3))); ent += ['-i', str(A[i])]
    fil.append(f'[{i}:a]atrim={a0:.3f}:{z0:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={d-.06:.3f}:d=0.06,aresample=48000,adelay={int(t*1000)}:all=1[a{i}]'); t += d + pausa
fil.append(''.join(f'[a{i}]' for i in range(len(L))) + f'amix=inputs={len(L)}:normalize=0:duration=longest,asetpts=N/SR/TB[m]')
subprocess.run(['ffmpeg', '-y', '-v', 'error', *ent, '-filter_complex', ';'.join(fil), '-map', '[m]', '-b:a', '192k', str(P / 'narracao.mp3')], check=True)
grava(frases, pal); (P / 'voz.json').write_text(json.dumps(dict(provedor=prov, voz=VOZ, **(dict(fixa=True) if o.voz or o.provedor else {}))), 'utf8')  # com que voz foi gravado
print(f'{t - pausa:.2f}s | {CAT[prov]["nome"]}: {VOZ} | {novas} frases gravadas, {len(L) - novas} reaproveitadas'); [print(f['inicio'], f['fim'], f['frase']) for f in frases]; print(' '.join(f"{p['palavra']}@{p['inicio']:.2f}" for p in pal))
