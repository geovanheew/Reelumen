"""ElevenLabs, modelos v3 e v4: grava várias frases num pedido só, para a voz ter contexto, e separa cada frase no PC.
O áudio que chegou é guardado inteiro antes de qualquer conta: erro na montagem nunca gasta crédito de novo."""
import asyncio, base64, json, math, re, subprocess, urllib.request
import numpy as np
API = 'api.elevenlabs.io'; WS = 'wss://' + API; SR = 44100; H = 441  # H: 10 ms de som
serve = lambda modelo: modelo.startswith(('eleven_v3', 'eleven_v4'))
silabas = lambda p: max(1, len(re.findall(r'[aeiouáéíóúâêôãõàü]+', p.lower())))

def blocos(falas, alvo=230, maximo=5):
    """[(início, fim)]: três a cinco frases por pedido. Texto comprido demais num pedido só faz a voz correr."""
    r, i = [], 0
    for j in range(1, len(falas) + 1):
        if j == len(falas) or j - i >= maximo or sum(map(len, falas[i:j])) >= alvo: r.append((i, j)); i = j
    if len(r) > 1 and r[-1][1] - r[-1][0] == 1: r[-2:] = [(r[-2][0], r[-1][1])]
    return r
def dirige(fala, jeito='', base='slowly'):
    """põe a direção da voz, que não é lida em voz alta: [upbeat, teasing] Duvida? O jeito da frase soma com o do canal; começando com "=", vale sozinho."""
    j = jeito.strip(' []'); t = j[1:].strip() if j.startswith('=') else ', '.join(x for x in (base, j) if x)
    return f'[{t}] {fala}' if t else fala
def saldo(chave):
    """(usados, limite) do mês, ou None se a chave não puder ver. Não gasta."""
    try:
        with urllib.request.urlopen(urllib.request.Request(f'https://{API}/v1/user/subscription', headers={'xi-api-key': chave, 'User-Agent': 'reelumen'}), timeout=20) as r: j = json.loads(r.read())
        return j['character_count'], j['character_limit']
    except Exception: return None

async def _pede(chave, voz, modelo, idioma, texto, firmeza):
    import aiohttp
    r = []; url = f'{WS}/v1/text-to-dialogue/stream-input?model_id={modelo}&output_format=mp3_44100_128&sync_alignment=true&language_code={idioma}'
    async with aiohttp.ClientSession() as s:
        async with s.ws_connect(url, headers={'xi-api-key': chave}, max_msg_size=0) as w:
            await w.send_json(dict(voices=[voz], voice_settings=dict(stability=firmeza)))
            await w.send_json(dict(inputs=[dict(text=texto + ' ', voice_id=voz)])); await w.send_json(dict(close_socket=True))
            async for m in w:
                if m.type != aiohttp.WSMsgType.TEXT: break
                j = json.loads(m.data)
                if j.get('error'): raise RuntimeError(f"{j['error']}: {j.get('message', '')}"[:300])
                if j.get('audio'): r.append(dict(audio=j['audio'], alinha=j.get('alignment')))
                if j.get('is_final'): return r
    raise RuntimeError('a conexão caiu antes do fim')
def grava(chave, voz, modelo, idioma, texto, mp3, firmeza=.5):
    """um pedido pago. Salva mp3 e os tempos de cada letra em .letras.json"""
    r = asyncio.run(asyncio.wait_for(_pede(chave, voz, modelo, idioma, texto, firmeza), 180)); som = [base64.b64decode(p['audio']) for p in r]
    if not som: raise RuntimeError('não veio áudio')
    mp3.write_bytes(b''.join(som)); mp3.with_suffix('.letras.json').write_text(json.dumps(letras([p['alinha'] for p in r], [len(b) * 8 / 128000 for b in som]), ensure_ascii=False), 'utf8')
def letras(alinhas, duracoes):
    """[[letra, início, fim]] em segundos. Os tempos de cada pedaço podem contar do começo do pedaço ou do começo do áudio: aceita os dois."""
    r, antes, solto = [], 0, False
    for a, d in zip(alinhas, duracoes):
        if a and a.get('chars'):
            t = a['char_start_times_ms']; solto = solto or bool(r) and t[0] / 1000 < r[-1][2] - .15; m = antes if solto else 0
            r += [[c, m + x / 1000, m + (x + y) / 1000] for c, x, y in zip(a['chars'], t, a['char_durations_ms'])]
        antes += d
    return r

def palavras(falas, L):
    """tempos das palavras de cada frase, pela posição das letras. L: [[letra, início, fim]], com ou sem as direções entre colchetes"""
    n, dentro = [], False
    for c, a, z in L:
        if c == '[': dentro = True
        elif c == ']': dentro = False
        elif not dentro and c.isalnum(): n.append((a, z))  # a pontuação carrega a pausa: fica fora do tempo da palavra
    conta = lambda k: sum(c.isalnum() for c in k); tot = sum(conta(f) for f in falas); r, s = [], 0
    if not n or not tot: return None
    for f in falas:
        q = []
        for k in f.split(): i = min(len(n) - 1, s * len(n) // tot); s += conta(k); q.append([k, n[i][0], n[max(i, math.ceil(s * len(n) / tot) - 1)][1] if conta(k) else n[i][0]])
        r.append(q)
    return r
def ritmo(w):
    """sílabas por segundo, sem contar as pausas de dentro da frase"""
    return sum(silabas(k[0]) for k in w) / max(.1, sum(k[2] - k[1] for k in w) + sum(min(.08, max(0, b[1] - a[2])) for a, b in zip(w, w[1:])))
def ff(*x, som=None): return subprocess.run(['ffmpeg', '-v', 'error', '-y', *x], input=som, capture_output=True, check=True).stdout
def corte(e, z, s, antes, piso):
    """onde separar duas frases: no meio do maior silêncio perto da virada. O tempo das letras pode errar meio segundo."""
    lo, hi = max(antes + 1, z - 70), min(len(e) - 1, s + 70); m = np.flatnonzero(np.diff(np.r_[False, e[lo:hi] < piso * .6, False].astype(int))); C = [(b - a - .6 * max(0, z - lo - b, a - (s - lo)), lo + (a + b) // 2) for a, b in zip(m[::2], m[1::2]) if b - a >= 8]
    return max(C)[1] if C else lo + int(np.argmin(e[lo:hi]))
def eco(x, sr=SR):
    """nota de quanto a voz é seca: variação das sílabas dividida pela variação rápida. Perto de 7 é voz de estúdio; abaixo de 6,5 há eco de sala."""
    from scipy.signal import butter, hilbert, sosfiltfilt
    r = []
    for faixa in ((300, 700), (700, 1500), (1500, 3000), (3000, 6000)):
        e = np.abs(hilbert(sosfiltfilt(butter(3, faixa, 'bp', fs=sr, output='sos'), x)))[::88]; f = np.fft.rfftfreq(len(e), 88 / sr); p = np.abs(np.fft.rfft(e - e.mean())) ** 2; r.append(p[(f > 3) & (f < 16)].sum() / max(1e-12, p[(f > 20) & (f < 80)].sum()))
    return float(np.mean(r))
def seca(x, sr=SR, forca=2., t60=.32, piso_db=-14):
    """tira o eco que a voz de IA copia da sala onde a pessoa gravou: calcula a cauda que cada som deixa 45 ms depois e abaixa só ela"""
    from scipy.signal import istft, lfilter, stft
    n, h = 1024, 256; X = stft(x, sr, nperseg=n, noverlap=n - h)[2]; P = np.abs(X) ** 2; d = round(.045 * sr / h); L = np.zeros_like(P); L[:, d:] = 10 ** (-6 * d * h / sr / t60) * lfilter([.25], [1, -.75], P, axis=1)[:, :-d]
    G = np.sqrt(np.clip(1 - forca * L / np.maximum(P, 1e-14), 10 ** (piso_db / 10), 1)); G = lfilter(np.ones(5) / 5, 1, np.pad(G, ((2, 2), (0, 0)), 'edge'), axis=0)[4:]; G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4  # sem saltos, para não soar metálico
    y = istft(X * G, sr, nperseg=n, noverlap=n - h)[1]; return np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)].astype(np.float32)
def limpa(x):
    """tira ronco grave, 's' forte e sopro entre as palavras, sem mexer na fala. Sem afftdn: ele atrasa o som 25 ms e come o fim da frase."""
    x = np.frombuffer(ff('-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=75,deesser=i=0.3:f=0.27', '-f', 'f32le', '-', som=x.astype(np.float32).tobytes()), np.float32); n = len(x) // H; voz = x[np.abs(x) > .01]
    if n < 3 or not len(voz): return x.copy()
    e = np.sqrt((x[:n * H].reshape(-1, H) ** 2).mean(1)); alto = np.convolve(np.pad(np.array([e[max(0, i - 1):i + 2].max() for i in range(n)]), 1, 'edge'), np.ones(3) / 3, 'valid')
    return x * np.interp(np.arange(len(x)), np.arange(n) * H + H / 2, np.clip((alto / np.sqrt((voz ** 2).mean()) * 10) ** 1.2, .22, 1))
def separa(mp3, W, saidas, vel=1, pausa_max=.38):
    """corta o bloco em um arquivo por frase, iguala volume e ritmo e encurta silêncio grande. Devolve as palavras com o tempo dentro de cada arquivo."""
    x = np.frombuffer(ff('-i', str(mp3), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'), np.float32); voz = x[np.abs(x) > .01]
    if len(voz) < SR // 4: raise RuntimeError('a gravação veio muda')
    if eco(x) < 6.5: x = seca(x); voz = x[np.abs(x) > .01]
    x = x / np.sqrt((voz ** 2).mean()) * .11; e = np.sqrt((x[:len(x) // H * H].reshape(-1, H) ** 2).mean(1)); piso = np.percentile(e, 95) * .035; q = lambda t: int(np.clip(round(t * 100), 0, len(e) - 1)); meio = [0]; R = []
    for a, b in zip(W, W[1:]): meio.append(corte(e, q(a[-1][2]), q(b[0][1]), meio[-1], piso))
    meio.append(len(e))
    for w, m0, m1, sai in zip(W, meio, meio[1:], saidas):
        som = np.flatnonzero(e[m0:m1] > piso * .6); a, z = (max(m0, m0 + int(som[0]) - 3), min(m1, m0 + int(som[-1]) + 5)) if len(som) else (m0, m1)  # só o silêncio das pontas sai: nenhum som se perde
        w = [[k, min(max(s, a / 100), z / 100), min(max(f, a / 100), z / 100)] for k, s, f in w]; y = x[a * H:z * H]; w = [[k, max(0, s - a / 100), max(0, f - a / 100)] for k, s, f in w]; v = np.r_[False, e[a:z] < piso, False]; d = np.flatnonzero(np.diff(v.astype(int))); lado = int(pausa_max * 50)
        for i, j in reversed(list(zip(d[::2], d[1::2]))):
            if i > 0 and j < z - a and j - i > 2 * lado:
                i, j = i + lado, j - lado; y = np.concatenate([y[:i * H], y[j * H:]])
                for k in w:
                    for t in (1, 2):
                        if k[t] * 100 > i: k[t] = max(i / 100, k[t] - (j - i) / 100)
        r = ritmo(w) / vel; f = max(.93, 6.4 / r) if r > 6.6 else 1;  # esticar mais que isso soa como eco
        n = min(len(y) // 2, 700); y = limpa(y); som = y[np.abs(y) > .01]; y = y * float(np.clip((.11 / max(1e-4, np.sqrt((som ** 2).mean()) if len(som) else .11)) ** .7, .7, 1.4)); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
        ff('-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={f:.3f}', str(sai), som=y.astype(np.float32).tobytes()); R.append(dict(palavras=[[k, round(s / f, 3), round(t / f, 3)] for k, s, t in w], dura=round(len(y) / SR / f, 3), ritmo=round(r * f * vel, 1)))
    return R
def sussurros(mp3, W):
    """[índice] das frases que saíram sopradas, em tom de segredo: pouco som com tom de voz e volume abaixo do bloco"""
    x = np.frombuffer(ff('-i', str(mp3), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'), np.float32); nivel = lambda s: np.sqrt((s[np.abs(s) > .01] ** 2).mean()) if (np.abs(s) > .01).any() else 0; geral = nivel(x); r = []
    for n, w in enumerate(W):
        s = x[int(w[0][1] * 16000):int(w[-1][2] * 16000)]; v = []
        for k in range(0, len(s) - 640, 320):
            q = s[k:k + 640] * np.hanning(640)
            if np.sqrt((q ** 2).mean()) > .012: a = np.correlate(q, q, 'full')[639:]; v.append(a[53:230].max() / a[0] > .5)
        if v and np.mean(v) < .68 and nivel(s) < geral * .75: r.append(n)
    return r
