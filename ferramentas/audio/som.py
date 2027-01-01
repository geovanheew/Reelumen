"""python ferramentas/audio/som.py <projeto> <video-mudo.mp4> <saida.mp4> [--sem voz,efeitos,trilha] [--voz-db -3] : narração + efeitos + trilha, com a VOZ sempre na frente.
Cada parte é nivelada sozinha antes de somar; o relatório compara voz e efeitos no mesmo instante."""
import sys, json, subprocess, re, tempfile, shutil
from pathlib import Path
import numpy as np
R = Path(__file__).resolve().parents[2]; f = sys.argv[1]; P = R / 'projetos' / f
v, o = Path(sys.argv[2]), Path(sys.argv[3]); J = json.loads((P / 'trabalho' / 'sons.json').read_text('utf8')); D = J['duracao']; ev = J['eventos']
T = Path(tempfile.mkdtemp()); SR = 48000; sem = sys.argv[sys.argv.index('--sem') + 1].split(',') if '--sem' in sys.argv else []; menos = float(sys.argv[sys.argv.index('--voz-db') + 1]) if '--voz-db' in sys.argv else 0
def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True)
def le(p, *flt): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), *flt, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(float)
def lufs(p): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-i', str(p), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
def grava(x, p): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', str(p)], input=x.astype(np.float32).tobytes(), check=True)
n = int(D * SR); cabe = lambda x: np.vstack([x, np.zeros((max(0, n - len(x)), 2))])[:n]; db = lambda g: 10 ** (g / 20)
def media(y, k): c = np.cumsum(np.r_[np.zeros(k // 2 + 1), y, np.zeros(k - k // 2 - 1)]); return np.r_[c[k:] - c[:-k], 0][:len(y)] / k   # média móvel centrada
def rms(x, j=.05): m = media((x ** 2).mean(1), int(j * SR)); return np.sqrt(np.maximum(m, 1e-12))
if {'voz', 'efeitos', 'trilha'} <= set(sem):  # vídeo mudo: a faixa de som existe, em silêncio, para o arquivo abrir em qualquer lugar
    ff('-i', v, '-f', 'lavfi', '-i', f'anullsrc=r={SR}:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-t', D, '-movflags', '+faststart', o); print(o, '| sem áudio'); shutil.rmtree(T); sys.exit()
# voz: -16 LUFS
if 'voz' in sem: voz = np.zeros((n, 2))
else:
    def fala_de(p): ff('-i', p, '-af', 'highpass=f=75,equalizer=f=3200:t=q:w=1.4:g=2,acompressor=threshold=-18dB:ratio=2:attack=8:release=160', '-ar', SR, '-ac', 2, '-c:a', 'pcm_f32le', T / 'v.wav'); return le(T / 'v.wav') * db(-16 - lufs(T / 'v.wav'))
    voz = cabe(fala_de(P / 'narracao.mp3'))
    for F in J.get('falas') or []: i = int(F['em'] * SR); x = fala_de(R / 'projetos' / F['pasta'] / 'narracao.mp3')[:n - i]; voz[i:i + len(x)] += x   # falas gravadas em outra pasta
# efeitos: todo arquivo parte do mesmo pico de energia; o número do filme (0 a 1,25) só gradua entre eles
AUD = ('.wav', '.mp3', '.ogg', '.m4a', '.flac'); acha = lambda d, nome: next((x for x in sorted(d.glob('*')) if x.suffix.lower() in AUD and x.stem.lower() == nome.lower()), None)
fx = np.zeros((n, 2)); cache = {}; faltam = sorted({e[0] for e in ev if not acha(R / 'sons', e[0])}) if 'efeitos' not in sem else []
if faltam: print('aviso: sem estes efeitos em sons/: ' + ', '.join(faltam) + '. O vídeo sai sem eles.'); ev = [e for e in ev if e[0] not in faltam]
for nome, t, vol in ([] if 'efeitos' in sem else ev):
    if nome not in cache: x = le(acha(R / 'sons', nome), '-af', 'highpass=f=35,lowpass=f=9000'); cache[nome] = x / rms(x).max() * db(-17.5)
    x = cache[nome]; i = int(t * SR); x = x[:n - i].copy(); d = min(len(x), int(.05 * SR)); x[len(x) - d:] *= np.linspace(1, 0, d)[:, None]; fx[i:i + len(x)] += x * min(vol, 1.25)
teto = db(-14.5); e = rms(fx, .03); fx *= np.minimum(1, teto / e)[:, None]                       # nenhum efeito somado passa de -14,5 dB
trilha = None if 'trilha' in sem else acha(P, 'trilha') or acha(R / 'sons', 'trilha')  # projetos/<nome>/trilha.mp3 vence sons/trilha.mp3
tr = le(trilha) if trilha else np.zeros((SR, 2)); tr = np.tile(tr, (int(np.ceil(n / len(tr))), 1))[:n]; tr *= db(-34) / max(np.sqrt((tr ** 2).mean()), 1e-9); tr[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None]
# abaixa efeitos (-6 dB) e trilha (-4 dB) enquanto há fala
fala = (rms(voz) > db(-38)).astype(float); k = int(.18 * SR); g = np.clip(media(fala, k) * 1.6, 0, 1)[:, None]; fx *= db(-6 * g); tr *= db(-4 * g)
mix = voz + fx + tr; G = (-16 if 'voz' not in sem else -20); grava(mix, T / 'mix.wav'); G -= lufs(T / 'mix.wav'); voz *= db(menos); mix = voz + fx + tr; k = min(n, int(1.2 * SR)); mix[:k] *= db(np.linspace(-5, 0, k))[:, None]; k = min(n, int(.03 * SR)); mix[:k] *= np.linspace(0, 1, k)[:, None]  # começa mais baixo e sobe em 1,2 s: quem abre o vídeo não leva susto
grava(mix, T / 'mix.wav')  # o ganho foi medido com a voz normal: baixar a voz não sobe os efeitos; sem voz, efeito e trilha não sobem até o volume da fala
if not np.isfinite(G) or G > 45: G = 0
ff('-i', v, '-i', T / 'mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', f'volume={G:.2f}dB,alimiter=limit=0.75:level=false:attack=3:release=60', '-ar', SR, '-c:a', 'aac', '-b:a', '192k', '-t', D, '-movflags', '+faststart', o)
if 'voz' in sem: print(o, '| sem voz'); shutil.rmtree(T); sys.exit()
if not ev and trilha is None: print(o, '| só a voz (nenhum efeito ou trilha em sons/)'); shutil.rmtree(T); sys.exit()
a, b = rms(voz, .4), rms(fx + tr, .4); m = fala > 0; q = 20 * np.log10(a[m] / np.maximum(b[m], 1e-6)); print(o); print(f'com fala: voz acima dos efeitos em {np.median(q):.1f} dB (pior trecho {np.percentile(q, 5):.1f} dB)')
print(f'efeito mais forte {20*np.log10(max(b.max(), 1e-6)):.1f} dB | voz mais forte {20*np.log10(a.max()):.1f} dB'); shutil.rmtree(T)
