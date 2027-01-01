"""python ferramentas/audio/voz.py <projeto> [--canal id] [--provedor edge] [--voz nome] [--ritmo +6%] [--pausa 0.48] : grava a narração, frase a frase.
  --sem-voz              não grava nada: calcula os tempos pelo tamanho das palavras, para as cenas e a legenda
  --listar [--json]      mostra as vozes disponíveis no idioma do canal
  --mostra               só escreve como cada frase vai ser falada e quanto gravar vai custar, sem gravar
  --refaz 7              grava de novo o bloco da frase 7, com o mesmo texto. Só para tomada que saiu ruim: gasta crédito
  --voz-do-canal         esquece a voz escolhida só para este vídeo e volta para a do canal
  --gasta                grava mesmo passando do limite de créditos do vídeo. Só quando o criador pedir
  --aceita               grava mesmo com palavra duvidosa. O normal é resolver em pronuncia.json
  --amostra ["frase"]    grava uma frase em sons/amostras/, para ouvir antes de escolher (--reusa: não grava de novo se já existir).
                         No ElevenLabs, sem dizer a frase, toca a amostra pronta do site deles, sem gravar nada
projetos/<nome>/direcao.json: { "3": "teasing" } é o jeito da frase 3; "jeito", "firmeza", "ritmo" e "pausa" valem para o vídeo inteiro e ganham do canal.
A voz vem de canais/<id>/canal.json; quem chama (reelumen.mjs e o site) diz qual é o canal. Cada provedor é uma função fala_*(texto, mp3) que devolve [[palavra, início, fim], ...].
Frase já gravada com a mesma voz é reaproveitada de trabalho/voz/: refazer uma frase não cobra as outras de novo."""
import argparse, asyncio, hashlib, json, os, re, shutil, subprocess, sys, tempfile, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent)); import pronuncia as PR, eleven as EL
R = Path(__file__).resolve().parents[2]; CAT = {v['id']: v for v in json.loads((R / 'guias/catalogo.json').read_text('utf8'))['vozes']}
a = argparse.ArgumentParser(); a.add_argument('filme', nargs='?'); a.add_argument('--canal'); a.add_argument('--json', action='store_true'); a.add_argument('--reusa', action='store_true'); a.add_argument('--provedor', choices=list(CAT)); a.add_argument('--voz'); a.add_argument('--modelo'); a.add_argument('--ritmo'); a.add_argument('--pausa', type=float); a.add_argument('--inicio', type=float, default=.12)
a.add_argument('--mostra', action='store_true'); a.add_argument('--aceita', action='store_true'); a.add_argument('--gasta', action='store_true'); a.add_argument('--sem-voz', action='store_true'); a.add_argument('--listar', action='store_true'); a.add_argument('--refaz', type=int); a.add_argument('--voz-do-canal', action='store_true'); PADRAO = 'Esta é a voz do seu canal. Gostou do jeito que ela fala?'; a.add_argument('--amostra', nargs='?', const=PADRAO); o = a.parse_args()
if o.canal and not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,40}', o.canal): sys.exit('canal inválido')
try: canal = json.loads((R / 'canais' / o.canal / 'canal.json').read_text('utf-8-sig')) if o.canal else {}
except FileNotFoundError: sys.exit(f'Não existe o canal {o.canal}')
except ValueError as e: sys.exit(f'canal.json tem erro de escrita: {e}')
C = canal.get('voz') or {}; IDIOMA = canal.get('idioma') or 'pt-BR'; P = R / 'projetos' / o.filme if o.filme else None
def le_json(f, nome):
    if not P or not f.exists(): return {}
    try: j = json.loads(f.read_text('utf-8-sig')); assert isinstance(j, dict); return j
    except (ValueError, AssertionError) as e: sys.exit(f'{nome} tem erro de escrita: {e}')
DIR = le_json(P and P / 'direcao.json', 'direcao.json'); antes = le_json(P and P / 'voz.json', 'voz.json'); FIXA = bool(antes.get('fixa')) and not (o.voz_do_canal or o.voz or o.provedor)
if FIXA and antes.get('provedor') in CAT: C = {**(C if antes['provedor'] == C.get('provedor') else {k: C[k] for k in ('ritmo', 'pausa') if k in C}), **{k: antes[k] for k in ('provedor', 'voz', 'modelo') if antes.get(k)}}; print(f"Voz escolhida só para este vídeo: {antes.get('voz')}. Para voltar à do canal, use --voz-do-canal", flush=True)
C = {**C, **{k: DIR[k] for k in ('jeito', 'firmeza', 'ritmo', 'pausa') if k in DIR}}; prov = o.provedor or C.get('provedor') or 'edge'
if prov not in CAT: sys.exit(f'Voz desconhecida em canal.json: {prov}. Use: {", ".join(CAT)}')
mesmo = prov == C.get('provedor')  # trocou de provedor na linha de comando? a voz do canal não serve para ele
VOZ = o.voz or (C.get('voz') if mesmo else None) or CAT[prov]['padrao']; MODELO = o.modelo or (C.get('modelo') if mesmo else None) or CAT[prov].get('modelo', '')
ritmo = o.ritmo or C.get('ritmo') or '+6%'; pausa = o.pausa if o.pausa is not None else C.get('pausa', .48)
if not re.fullmatch(r'[+-]\d{1,2}%', ritmo): sys.exit(f'ritmo inválido: {ritmo}. Use algo como +6% ou -5%')
VEL = 1 + int(ritmo[:-1]) / 100; EM_BLOCO = prov == 'elevenlabs' and EL.serve(MODELO); JEITO = C['jeito'] if 'jeito' in C else 'slowly' if VEL <= 1.08 else ''; FIRMEZA = float(C.get('firmeza', .5)); POR_BLOCO = bool(C.get('tomPorBloco')); LIMITE = C.get('limite') or CAT[prov].get('limite') or 0; preco = lambda n: int(np.ceil(n * CAT[prov].get('letra', {}).get(MODELO, CAT[prov].get('letra', {}).get('', 1))))
DIC = {}
def pronuncia(frases, pasta=None):
    global DIC
    """[grupos falados de cada frase]. Palavra que a voz pode errar para tudo aqui, antes de gravar (ferramentas/audio/pronuncia.py)"""
    if prov == 'minha-voz': return [[(1, k) for k in x.split()] for x in frases]
    pt = IDIOMA.lower().startswith('pt')
    try: DIC = dic = PR.dicionario(*([R / 'guias/pronuncia.json'] if pt else []), *([R / 'canais' / o.canal / 'pronuncia.json'] if o.canal else []), *([pasta / 'pronuncia.json'] if pasta else []))
    except ValueError as e: sys.exit(str(e))
    r = [PR.prepara(x, dic, pt) for x in frases]; [print(f'confira a frase {i + 1}: "{q[0]}" sozinha pode soar como "{q[1]}"' + ('. Uma direção em direcao.json, como teasing, costuma resolver' if EM_BLOCO else '')) for i, x in enumerate(frases) if pt and (q := PR.sozinha(x, dic)) and not (EM_BLOCO and str(DIR.get(str(i + 1), '')).strip())]; duv = [(i + 1, *d) for i, (_, D, _) in enumerate(r) for d in D]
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
    except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r ferramentas/requirements.txt')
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
    if EM_BLOCO: cru = mp3.with_name(mp3.stem + '-inteiro.mp3'); em_bloco([EL.dirige(tx, base=JEITO)], cru); r = separa([tx], cru, [mp3])[0]; return r['palavras']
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
def em_bloco(ditas, cru, caiu=lambda e: None):
    try: EL.grava(chave('ELEVENLABS_API_KEY'), VOZ, MODELO, IDIOMA.split('-')[0].lower(), '\n\n'.join(ditas), cru, FIRMEZA)
    except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r ferramentas/requirements.txt')
    except EL.Caiu as e: mais = caiu(e); sys.exit(f'ElevenLabs não gravou ({e}). Não vou tentar de novo sozinho, para não gastar crédito.' + (f' {mais}' if mais else ''))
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
        except ImportError: sys.exit('Falta a biblioteca da voz. Rode: python -m pip install -r ferramentas/requirements.txt')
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
def amostra_pronta(f):
    """o ElevenLabs tem um áudio de demonstração de cada voz: ouvir esse não pede gravação nenhuma"""
    if o.reusa and f.exists(): return True
    u = json.loads(pede(f'https://api.elevenlabs.io/v1/voices/{urllib.parse.quote(VOZ, safe="")}', {'xi-api-key': chave('ELEVENLABS_API_KEY')})).get('preview_url') or ''
    if not u.startswith('https://'): print('Esta voz não tem amostra pronta. Para gravar uma frase, que gasta crédito: --amostra "sua frase"'); return False
    f.write_bytes(pede(u, {})); return True  # sem a chave: o arquivo é público
if o.amostra:
    if prov == 'elevenlabs' and o.amostra == PADRAO:
        if not VOZ: sys.exit('Escolha uma voz: node reelumen.mjs vozes elevenlabs')
        d = R / 'sons/amostras'; d.mkdir(parents=True, exist_ok=True); f = d / (re.sub(r'[^\w-]', '_', f'elevenlabs-{VOZ}-pronta') + '.mp3')
        if not amostra_pronta(f): sys.exit('Esta voz não tem amostra pronta para ouvir de graça.')
        print(f'Ouça: {f.relative_to(R).as_posix()}'); sys.exit()
    if prov == 'elevenlabs': print(f'Gravar esta amostra gasta cerca de {preco(len(EL.dirige(o.amostra, base=JEITO) if EM_BLOCO else o.amostra))} créditos.', flush=True)
    if prov == 'minha-voz': sys.exit('Com a sua própria voz não há amostra: é só gravar.')
    d = R / 'sons/amostras'; d.mkdir(parents=True, exist_ok=True); f = d / (re.sub(r'[^\w-]', '_', f'{prov}-{VOZ}-{ritmo}') + '.mp3'); o.reusa and f.exists() or grava_frase(PR.falado(pronuncia([o.amostra])[0]), f); print(f'Ouça: {f.relative_to(R).as_posix()}'); sys.exit()

# ---------- narração do projeto ----------
if not o.filme: a.error('diga o projeto')
L = [x.strip() for x in (P / 'narracao.txt').read_text('utf-8-sig').splitlines() if x.strip()]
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
    FALA = [PR.falado(g) for g in FG]; JT = [str(DIR.get(str(i + 1), '')) for i in range(len(L))]; dita = lambda i, j: EL.bloco(FALA[i:j], JT[i:j], JEITO, not POR_BLOCO); letras = lambda i, j: len('\n\n'.join(dita(i, j)))
    arq = lambda i, j: G / f"bloco-{ident([VOZ, MODELO, IDIOMA, dita(i, j)] + ([FIRMEZA] if FIRMEZA != .5 else []))}.mp3"; pronto = lambda i, j: (m := arq(i, j)).exists() and m.with_suffix('.letras.json').exists()
    # como dividir em blocos: mexer numa frase não pode empurrar as outras. Entre a divisão guardada, a da última gravação e uma nova, vale a que gasta menos
    bj = G / 'blocos.json'; DV = []; guardada = le_json(bj, 'trabalho/voz/blocos.json')
    if guardada: DV.append(EL.mantem(FALA, guardada['falas'], [tuple(x) for x in guardada['blocos']]))
    if (P / 'frases.json').exists():
        try: v = [PR.falado(PR.prepara(x['frase'], DIC, IDIOMA.lower().startswith('pt'))[0]) for x in json.loads((P / 'frases.json').read_text('utf8'))]; DV.append(EL.mantem(FALA, v, EL.blocos(v)))
        except (ValueError, KeyError, TypeError): pass
    DV.append(EL.blocos(FALA)); refaz = lambda i, j: o.refaz is not None and i < o.refaz <= j; faltam = lambda d: [(i, j) for i, j in d if refaz(i, j) or not pronto(i, j)]; DIVISAO = min(DV, key=lambda d: sum(letras(i, j) for i, j in faltam(d)))
    BL = [(i, j, arq(i, j)) for i, j in DIVISAO]; falta = [b for b in BL if b[:2] in faltam(DIVISAO)]; CUSTO = preco(sum(letras(i, j) for i, j, _ in falta))
elif prov == 'elevenlabs': FALA = [PR.falado(g) for g in FG]; falta = [i for i, tx in enumerate(FALA) if o.refaz == i + 1 or not (G / (ident([prov, VOZ, MODELO, ritmo, IDIOMA, tx]) + '.json')).exists()]; CUSTO = preco(sum(len(FALA[i]) for i in falta))
if o.refaz is not None and not 1 <= o.refaz <= len(L): sys.exit(f'Não existe a frase {o.refaz}: a narração tem {len(L)}')
PAGA = prov == 'elevenlabs'; quais = lambda: ', '.join(f'{i + 1} a {j}' if j - i > 1 else str(j) for i, j in ([b[:2] for b in falta] if EM_BLOCO else [(i, i + 1) for i in falta]))
if o.mostra:
    print(f'Voz: {CAT[prov]["nome"].split(" (")[0]}, {VOZ or "?"}' + (f', modelo {MODELO}, tom "{JEITO or "nenhum"}", firmeza {FIRMEZA:g}' if EM_BLOCO else ''))
    if PAGA: print(f'Gravar agora gasta cerca de {CUSTO} créditos' + (f': grava as frases {quais()}.' if falta else ': tudo já está gravado.'))
    for i, (tx, g) in enumerate(zip(L, FG)): f = PR.falado(g); print(f'{i + 1:3} {tx}' + (f'\n    fala: {f}' if f != ' '.join(tx.split()) else ''))
    sys.exit()
if prov == 'minha-voz' and (falta := [i + 1 for i in range(len(L)) if not gravacao(i)]): sys.exit(f'Faltam gravações em projetos/{o.filme}/voz/ para as frases: {", ".join(map(str, falta))} (exemplo: {falta[0]}.wav)')
def no_site(texto):  # a página Produção mostra; falhar aqui nunca para a gravação
    f = P / 'trabalho' / 'andamento.json'
    if os.environ.get('REELUMEN_ANDAMENTO') != '1': return
    try: j = json.loads(f.read_text('utf8')); j['detalhe'] = texto; n = f.with_suffix('.json.tmp'); n.write_text(json.dumps(j), 'utf8'); os.replace(n, f)
    except (OSError, ValueError): pass
G.mkdir(parents=True, exist_ok=True); A, W, novas, LIM = [], [], 0, {}
gj = G / 'gasto.json'; gasto = json.loads(gj.read_text('utf8')) if gj.exists() else 0; comeco = gasto; SALDO = None
def soma(n):
    """o gasto do vídeo é anotado ANTES de cada pedido: se a internet cair, ele não some da conta"""
    global gasto; gasto = max(0, gasto + n); gj.write_text(str(gasto), 'utf8')
def antes_de_gastar():
    global SALDO
    SALDO = s = EL.saldo(chave('ELEVENLABS_API_KEY')); print(f'Vai gastar cerca de {CUSTO} créditos ({MODELO}), com as frases {quais()}.' + (f' Restam {s[1] - s[0]} de {s[1]} neste mês.' if s else ' Não consegui ver o saldo.'), flush=True)
    if s and s[1] - s[0] < CUSTO: sys.exit('PAREI ANTES DE GASTAR: não há créditos para a narração inteira.')
    if LIMITE and gasto + CUSTO > LIMITE and not o.gasta: sys.exit(f'PAREI ANTES DE GASTAR: este vídeo já usou cerca de {gasto} créditos e o limite é {LIMITE}. Pergunte ao criador; se ele aceitar, rode com --gasta.')
def depois_de_gastar():
    """troca a estimativa pelo que saiu do saldo. O contador do site pode atrasar ou somar outro uso da conta: número muito diferente só é avisado"""
    s = SALDO and EL.saldo(chave('ELEVENLABS_API_KEY')); conta = gasto - comeco
    if not s: return
    real = s[0] - SALDO[0]
    if conta and .5 * conta <= real <= 2 * conta: soma(real - conta); print(f'Gastou {real} créditos. Restam {s[1] - s[0]} de {s[1]}.')
    else: print(f'Gastou cerca de {conta} créditos. O contador do ElevenLabs mostra {real}: ele pode demorar a atualizar.')
def guarda_antiga(m):
    """--refaz: a tomada de antes já foi paga, então vai para trabalho/voz/antes/"""
    for f in (m, m.with_suffix('.letras.json'), m.with_suffix('.json')):
        if f.exists(): d = G / 'antes'; d.mkdir(exist_ok=True); n = len(list(d.glob(f'*-{f.name}'))) + 1; shutil.copy2(f, d / f'{n}-{f.name}')
if EM_BLOCO:
    if not VOZ: sys.exit('Escolha uma voz: node reelumen.mjs vozes elevenlabs')
    if falta: antes_de_gastar()
    poe_blocos = lambda: bj.write_text(json.dumps(dict(falas=FALA, blocos=DIVISAO), ensure_ascii=False), 'utf8'); poe_blocos()
    for q, (i, j, cru) in enumerate(falta):
        no_site(f'Gravando o bloco {q + 1} de {len(falta)}: frases {i + 1} a {j}, de {len(L)}.'); custo = preco(letras(i, j)); soma(custo)
        def caiu(e):
            if not e.cobrado: soma(-custo); return ''
            k = EL.salva(e.mp3, FALA[i:j], lambda k: arq(i, i + k)) if e.mp3 and not refaz(i, j) else 0
            if not k: return 'O que chegou ficou em trabalho/voz, com nome terminado em .parcial.mp3.' if e.mp3 else ''
            n = DIVISAO.index((i, j)); DIVISAO[n:n + 1] = [(i, i + k), (i + k, j)]; poe_blocos(); return f'As frases {i + 1} a {i + k} chegaram inteiras e foram guardadas: ao rodar voz de novo, elas não são cobradas.'
        if refaz(i, j): guarda_antiga(cru)
        em_bloco(dita(i, j), cru, caiu); novas += j - i
    if falta: depois_de_gastar()
    ruins = []; no_site('Separando as frases, tirando eco e ruído e igualando o volume. Isto não gasta crédito.')
    for i, j, cru in BL:
        w = EL.palavras(FALA[i:j], json.loads(cru.with_suffix('.letras.json').read_text('utf8')))
        for n, q in EL.defeitos(cru, w) if w else []: print(f'OUÇA a frase {i + n + 1}: {q}'); ruins.append(i + n + 1)
        sai = [G / f'{cru.stem[6:]}-{k + 1}.wav' for k in range(i, j)]
        for k, (f, r) in enumerate(zip(sai, separa(FALA[i:j], cru, sai))): A.append(f); W.append(r['palavras']); LIM[i + k] = (0, r['dura']); print(f"frase {i + k + 1}: {r['ritmo']} sílabas por segundo") if r['ritmo'] > 6.8 * VEL else 0
if PAGA and not EM_BLOCO and falta: antes_de_gastar()
for i, tx in enumerate([] if EM_BLOCO else (PR.falado(g) for g in FG)):  # aqui tx é o texto falado
    marca = [prov, VOZ, MODELO, ritmo, IDIOMA, tx] + ([hashlib.sha1(gravacao(i).read_bytes()).hexdigest()] if prov == 'minha-voz' else [])
    m = G / (ident(marca) + '.mp3'); j = m.with_suffix('.json')
    if o.refaz == i + 1 and prov != 'minha-voz' or not (m.exists() and j.exists()): no_site(f'Gravando a frase {i + 1} de {len(L)}.'); guarda_antiga(m); PAGA and soma(preco(len(tx))); w = grava_frase(tx, m, i); j.write_text(json.dumps(w), 'utf8'); novas += 1
    A.append(m); W.append(json.loads(j.read_text('utf8')))
if PAGA and not EM_BLOCO and falta: depois_de_gastar()
W = [PR.tempos(tx, g, w) for tx, g, w in zip(L, FG, W)]; t = o.inicio; frases, pal, ent, fil = [], [], [], []
for i, (tx, w) in enumerate(zip(L, W)):
    a0, z0 = LIM.get(i) or (max(0, w[0][1] - .06), w[-1][2] + .16); d = z0 - a0; toks = tx.split(); ini = t
    for k, (p, x, y) in enumerate(w): pal.append(dict(palavra=toks[k] if len(toks) == len(w) else p, inicio=round(t + x - a0, 3), fim=round(t + y - a0, 3)))
    if len(toks) != len(w): print('aviso: palavras diferentes', toks, [x[0] for x in w])
    frases.append(dict(indice=i + 1, frase=tx, inicio=round(ini, 3), fim=round(ini + d, 3))); ent += ['-i', str(A[i])]
    fil.append(f'[{i}:a]atrim={a0:.3f}:{z0:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={d-.06:.3f}:d=0.06,aresample=48000,adelay={int(t*1000)}:all=1[a{i}]'); t += d + pausa
fil.append(''.join(f'[a{i}]' for i in range(len(L))) + f'amix=inputs={len(L)}:normalize=0:duration=longest,asetpts=N/SR/TB[m]')
subprocess.run(['ffmpeg', '-y', '-v', 'error', *ent, '-filter_complex', ';'.join(fil), '-map', '[m]', '-b:a', '192k', str(P / 'narracao.mp3')], check=True)
grava(frases, pal); (P / 'voz.json').write_text(json.dumps(dict(provedor=prov, voz=VOZ, **(dict(modelo=MODELO) if MODELO else {}), **(dict(fixa=True) if o.voz or o.provedor or FIXA else {}))), 'utf8')  # com que voz foi gravado
print(f'{t - pausa:.2f}s | {CAT[prov]["nome"]}: {VOZ} | {novas} frases gravadas, {len(L) - novas} reaproveitadas'); [print(f['inicio'], f['fim'], f['frase']) for f in frases]; print(' '.join(f"{p['palavra']}@{p['inicio']:.2f}" for p in pal))
