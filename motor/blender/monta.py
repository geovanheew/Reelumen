"""Junta os planos, dá o acabamento de câmera (brilho, vinheta, grão) e escreve legenda e rótulos. Roda no PC: mudar texto não gasta placa."""
import json, math, multiprocessing, os, re, subprocess
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
FONTE = next((f for f in (os.environ.get('REELUMEN_FONTE', '-'), 'C:/Windows/Fonts/seguibl.ttf', 'C:/Windows/Fonts/arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if Path(f).exists()), None)
JANELA = dict(creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
sai = lambda x: 1 - (1 - min(1, max(0, x))) ** 4
mix = lambda a, b, k: a + (b - a) * k
@lru_cache(64)
def fonte(p): return ImageFont.truetype(FONTE, max(4, round(p)))
def hexa(c, a=255): return (*[int(c[i:i + 2], 16) for i in (1, 3, 5)], a)
# "by REELUMEN" do plano Free: os mesmos traços de motor/logo.js. Cada letra é uma lista de linhas; A é a curva
_arco = lambda cx, cy, r, a, b: [(cx + r * math.cos(math.radians(a + (b - a) * i / 24)), cy + r * math.sin(math.radians(a + (b - a) * i / 24))) for i in range(25)]
_E = [[(52, 0), (0, 0), (0, 100), (52, 100)], [(0, 50), (44, 50)]]
LETRAS = [([[(0, 100), (0, 0), (36, 0), *_arco(36, 27, 27, -90, 90), (0, 54)], [(32, 54), (62, 100)]], 62), (_E, 52), (_E, 52), ([[(0, 0), (0, 100), (48, 100)]], 48), ([[(0, 0), *_arco(31, 69, 31, 180, 0), (62, 0)]], 62), ([[(0, 100), (0, 0), (38, 58), (76, 0), (76, 100)]], 76), (_E, 52), ([[(0, 100), (0, 0), (64, 100), (64, 0)]], 64)]
@lru_cache(4)
def selo(W, H):
    """(imagem, x, y) da marca, pequena, no canto direito de baixo"""
    E, S = min(W, H) / 540, 4; k = .115 * E * S; larg = sum(w + 38 for _, w in LETRAS) - 38; mg = 40 * k; f = fonte(15 * E * S); by = f.getlength('by'); esp = 6 * E * S
    c = Image.new('RGBA', (math.ceil(larg * k + 2 * mg + by + esp), math.ceil(100 * k + 2 * mg)), (4, 6, 8, 0)); d = ImageDraw.Draw(c); x0 = mg + by + esp; y0 = mg; d.text((mg, y0 + 100 * k), 'by', font=f, anchor='ls', fill='#fff', stroke_width=round(1.5 * E * S), stroke_fill=(4, 6, 8, 179))
    for g, cores in ((19 + 26, [(4, 6, 8, 179)] * 2), (19, [(255, 255, 255, 255), (255, 194, 61, 255)])):
        x, r = x0, g * k / 2
        for i, (linhas, w) in enumerate(LETRAS):
            for l in linhas:
                p = [(x + a * k, y0 + b * k) for a, b in l]; d.line(p, fill=cores[i > 2], width=round(2 * r), joint='curve'); [d.ellipse((a - r, b - r, a + r, b + r), fill=cores[i > 2]) for a, b in (p[0], p[-1])]
            x += (w + 38) * k
    c.putalpha(c.getchannel('A').point(lambda v: round(v * .8))); c = c.resize((round(c.width / S), round(c.height / S)), Image.LANCZOS); return c, round(W - 20 * E + mg / S - c.width), round(H - 20 * E + mg / S - c.height)
class Textos:
    SS = 2  # desenha no dobro e reduz: borda lisa
    def __init__(self, W, H, palavras, frases, textos, duracao, fps, cor='#ffc23d', legenda=True, rotulos=True, lado=None, marca=False):
        self.marca = marca; self.lado = lado and Path(lado); self.W, self.H, self.E, self.cor, self.fps = W, H, min(W, H) / 540, cor, fps; self.textos = textos if rotulos else []; self.pontos = [{q: (x, y) for q, x, y in t.get('pontos', [])} for t in self.textos]; self.blocos = self.divide(palavras, frases, duracao) if legenda else []; self.cache = {}
    def divide(self, P, F, D):  # blocos de até 3 palavras, quebrando em pontuação
        ini = [f['inicio'] for f in F]; curtas = [f for f in F if len(f['frase']) <= 21]; curta = lambda x: any(f['inicio'] - .05 <= x < f['fim'] for f in curtas); B = []; fim = False
        for p in P:
            b = B[-1] if B else None; x = p['palavra']
            if not b or fim or any(f > b[0]['inicio'] + .05 and p['inicio'] > f - .05 for f in ini) or len(b) >= (4 if curta(b[0]['inicio']) else 3) or len(' '.join(k['palavra'] for k in b) + x) > 21: B.append([p])
            else: b.append(p)
            fim = bool(re.search(r'[.,:;?!]$', x))
        return [dict(p=b, a=b[0]['inicio'], z=D if i == len(B) - 1 else min(b[-1]['fim'] + .25, B[i + 1][0]['inicio'])) for i, b in enumerate(B)]
    def legenda(self, im, t):
        n = next((i for i, b in enumerate(self.blocos) if b['a'] <= t < b['z']), None)
        if n is None: return
        b = self.blocos[n]; viva = max((i for i, p in enumerate(b['p']) if t >= p['inicio']), default=0); ch = (n, viva)
        if ch not in self.cache:
            ps = [re.sub(r'[.,:;]$', '', p['palavra']).upper() for p in b['p']]; tam = 37 * self.E * self.SS
            while True:
                f = fonte(tam); l = [f.getlength(s) for s in ps]; esp = tam * .28; tot = sum(l) + esp * (len(ps) - 1)
                if tot <= self.W * .86 * self.SS: break
                tam *= .95
            m = tam * .25; c = Image.new('RGBA', (round(tot + 2 * m), round(tam * 1.7)), (4, 6, 8, 0)); d = ImageDraw.Draw(c); x = m
            for i, s in enumerate(ps): d.text((x, tam * 1.2), s, font=f, anchor='ls', fill=hexa(self.cor) if i == viva else (247, 245, 239, 255), stroke_width=round(tam * .09), stroke_fill=(4, 6, 8, 225)); x += l[i] + esp
            c = c.resize((c.width // self.SS, c.height // self.SS), Image.LANCZOS); self.cache = {k: v for k, v in self.cache.items() if k[0] >= n}; self.cache[ch] = (c, tam * 1.2 / self.SS)
        c, base = self.cache[ch]; k = min(1, (t - b['a']) / .1); self.cola(im, c, (self.W - c.width) / 2, self.H * .775 + (1 - k) * 8 * self.E - base, k)
    def cola(self, im, c, x, y, k):
        if k < 1: c = c.copy(); c.putalpha(c.getchannel('A').point(lambda v: round(v * k)))
        im.paste(c, (round(x), round(y)), c)
    def rotulo(self, im, o, p, t):
        k = min(sai((t - o['a']) / .35), sai((o['z'] - t) / .2)); W, H, E = self.W, self.H, self.E
        if k <= 0 or not p: return
        px, py = p[0] * W, p[1] * H; lado = o['lado']; f1, f2 = fonte(25 * E * self.SS), fonte(15 * E * self.SS); l = max(f1.getlength(o['titulo']), f2.getlength(o['sub'] or '')) / self.SS; x = px + lado * 62 * E; x = max(26 * E, min(x, W - l - 26 * E)) if lado > 0 else min(W - 26 * E, max(x, l + 26 * E)); y = o['y'] * H if o['y'] is not None else py - 58 * E
        xs, ys = [px, x, x + lado * l], [py, y - 28 * E, y + 40 * E]; x0, y0 = math.floor(min(xs) - 14 * E), math.floor(min(ys) - 14 * E); w, h = math.ceil(max(xs) + 14 * E) - x0, math.ceil(max(ys) + 14 * E) - y0
        if w > 3 * W or h > 3 * H: return
        S = self.SS; c = Image.new('RGBA', (w * S, h * S), (4, 6, 8, 0)); d = ImageDraw.Draw(c); q = lambda a, b: ((a - x0) * S, (b - y0) * S); linha = [q(px, py), q(mix(px, x, k), mix(py, y + 8 * E, k)), q(x + lado * l * k, y + 8 * E)]
        for cr, g in (((4, 6, 8, 180), 5), (hexa(self.cor), 2)): d.line(linha, fill=cr, width=max(1, round(g * E * S)), joint='curve')
        r = 4.5 * E * S; a, b = q(px, py); d.ellipse((a - r, b - r, a + r, b + r), fill=hexa(self.cor)); an = 'ls' if lado > 0 else 'rs'; d.text(q(x, y), o['titulo'], font=f1, anchor=an, fill='#fff', stroke_width=round(2.4 * E * S), stroke_fill=(4, 6, 8, 217))
        if o['sub']: d.text(q(x, y + 29 * E), o['sub'], font=f2, anchor=an, fill='#e6e9ea', stroke_width=round(1.9 * E * S), stroke_fill=(4, 6, 8, 217))
        self.cola(im, c.resize((w, h), Image.LANCZOS), x0, y0, k)
    def numero(self, im, o, t):
        k = min(sai((t - o['a']) / .3), sai((o['z'] - t) / .2)); E, S = self.E, self.SS; c = Image.new('RGBA', (self.W * S, round(150 * E) * S), (4, 6, 8, 0)); d = ImageDraw.Draw(c); d.text((self.W * S / 2, 96 * E * S), o['titulo'], font=fonte(88 * E * S), anchor='ms', fill='#fff', stroke_width=round(4 * E * S), stroke_fill=(4, 6, 8, 217)); d.text((self.W * S / 2, 128 * E * S), o['sub'], font=fonte(19 * E * S), anchor='ms', fill=self.cor, stroke_width=round(2.4 * E * S), stroke_fill=(4, 6, 8, 217)); self.cola(im, c.resize((c.width // S, c.height // S), Image.LANCZOS), 0, self.H * .205 - 96 * E, k)
    def compara(self, im, o, i, t):
        """cortina entre outro desenho da mesma cena (projetos/<nome>/tres/quadros/<quadro>.png) e o Cycles. Linha: tela toda, metade, some"""
        f = self.lado and next((q for q in (self.lado / f'{i:05d}.png', self.lado / f'{i:05d}.jpg') if q.exists()), None)
        if not f: raise SystemExit(f'PAROU: falta o quadro {i} da comparação. Rode tres/exporta.py e tres/desenha.mjs')
        s = lambda a, b: (lambda x: x * x * (3 - 2 * x))(min(1, max(0, (t - a) / (b - a)))); g = o['agora']; k = 1.02 - .52 * s(g, g + .8) - .55 * s(o['z'] - 1.15, o['z'] - .45); x = round(k * self.W); W, H, E = self.W, self.H, self.E
        if x > 0:
            b = Image.open(f).convert('RGB'); b = b if b.size == (W, H) else b.resize((W, H), Image.LANCZOS); im.paste(b.crop((0, 0, min(x, W), H)), (0, 0))
        d = ImageDraw.Draw(im)
        if 0 < x < W: d.rectangle((x - 2 * E, 0, x + 1 * E, H), fill='#fff')
        for texto, c, a, z in ((o['titulo'], '#ffffff', 0, x), (o['sub'], self.cor, x, W)):  # cada nome fica do seu lado e só aparece se couber
            fo = fonte(21 * E); l = fo.getlength(texto)
            if z - a >= l + 20 * E: d.text(((max(a, 0) + min(z, W)) / 2, H * .14), texto, font=fo, anchor='ms', fill=c, stroke_width=round(3 * E), stroke_fill=(4, 6, 8))
    def poe(self, im, i):
        t = i / self.fps
        for o in self.textos: o['tipo'] == 'compara' and o['a'] <= t < o['z'] and self.compara(im, o, i, t)
        for o, p in zip(self.textos, self.pontos):
            if o['tipo'] != 'compara' and o['a'] <= t <= o['z']: self.rotulo(im, o, p.get(i), t) if o['tipo'] == 'rotulo' else self.numero(im, o, t)
        self.legenda(im, t)
        if self.marca: im.paste(*(lambda c, x, y: (c, (x, y), c))(*selo(self.W, self.H)))
def acabamento(cfg, H):
    """filtro do ffmpeg: luz espalhada em volta do que brilha e cantos mais escuros"""
    f = 'null'
    if cfg.get('brilho', True): f = f'format=gbrp,split[a][b];[b]curves=all=0/0 0.72/0 1/1,scale={H * 9 // 64}:{H // 4}:flags=area,gblur=sigma={H / 280:.2f}:steps=2,scale={H * 9 // 16}:{H}:flags=bicubic,format=gbrp[g];[a][g]blend=all_mode=screen:all_opacity=0.35'
    return f + (',vignette=angle=PI/7' if cfg.get('vinheta', True) else '')
# NVENC: a placa do Colab comprime o vídeo e sobra processador para o acabamento. Quem liga é fecha.py, depois de testar
CODEC = lambda rapido: [*(['-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '27' if rapido else '24', '-b:v', '0'] if os.environ.get('REELUMEN_NVENC') else ['-c:v', 'libx264', '-preset', 'veryfast' if rapido else 'medium', '-crf', '20' if rapido else '17']), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart']
def amplia(W, H, larg):
    """desenho menor que o vídeo (config 'desenho'): amplia com filtro nítido e devolve o contorno"""
    return f'scale={W}:{H}:flags=lanczos,unsharp=5:5:0.55:5:5:0,' if larg and larg != W else ''
def fatia(a):
    partes, i0, saida, meta, palavras, frases, W, H, cor, cfg, rapido, larg, k = a; lista = Path(saida).with_suffix('.txt'); lista.write_text(''.join(f"file '{Path(p).resolve().as_posix()}'\n" for p in partes), 'utf8')
    T = Textos(W, H, palavras, frases, meta['textos'], meta['duracao'], meta['fps'], cor, cfg.get('legenda', True), cfg.get('rotulos', True), cfg.get('lado'), cfg.get('marca'))
    le = subprocess.Popen(['ffmpeg', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lista), '-filter_complex', f"[0:v]{amplia(W, H, larg)}scale=in_range=tv:out_range=pc:in_color_matrix=bt709,format=gbrp,{acabamento(cfg, H)},format=rgb24[v]", '-map', '[v]', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, **JANELA)
    grao = f'noise=alls=5:allf=t:all_seed={1000 + 77 * k},' if cfg.get('granulado', True) else ''; es = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(meta['fps']), '-i', '-', '-vf', f'{grao}scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', *CODEC(rapido), str(saida)], stdin=subprocess.PIPE, **JANELA); n = i0
    while len(b := le.stdout.read(W * H * 3)) == W * H * 3: im = Image.frombytes('RGB', (W, H), b); T.poe(im, n); es.stdin.write(im.tobytes()); n += 1
    es.stdin.close(); c = es.wait() or le.wait(); lista.unlink()
    if c: raise SystemExit('PAROU: o ffmpeg falhou na montagem')
    return n - i0
def filme(partes, meta, palavras, frases, saida, W, H, cor, cfg, rapido=False, fatias=1):
    """fatias > 1 monta pedaços ao mesmo tempo e junta sem recomprimir"""
    larg = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width', '-of', 'csv=p=0', str(partes[0])], capture_output=True, text=True, **JANELA).stdout.strip().strip(',') or W)
    P = list(zip(partes, meta['planos'])); alvo = meta['total'] / fatias; G = []
    for p, m in P: (G.append([(p, m)]) if not G or m['i0'] >= alvo * len(G) else G[-1].append((p, m)))
    s = Path(saida); L = [([p for p, _ in g], g[0][1]['i0'], str(s if len(G) == 1 else s.with_name(f'{s.stem}-{k}.mp4')), meta, palavras, frases, W, H, cor, cfg, rapido, larg, k) for k, g in enumerate(G)]
    if len(G) == 1: n = fatia(L[0])
    else:
        with multiprocessing.Pool(len(G)) as p: n = sum(p.map(fatia, L, 1))
        t = s.with_suffix('.junta.txt'); t.write_text(''.join(f"file '{Path(a[2]).resolve().as_posix()}'\n" for a in L), 'utf8'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(t), '-c', 'copy', '-movflags', '+faststart', str(s)], check=True, **JANELA); t.unlink(); [Path(a[2]).unlink() for a in L]
    if n != meta['total']: raise SystemExit(f'PAROU: a montagem saiu com {n} de {meta["total"]} quadros')
def foto(origem, meta, i, palavras, frases, saida, W, H, cor, cfg):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(origem), '-filter_complex', f'[0:v]format=gbrp,{acabamento(cfg, H)},format=rgb24[v]', '-map', '[v]', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True, **JANELA); im = Image.frombytes('RGB', (W, H), r.stdout); Textos(W, H, palavras, frases, meta['textos'], meta['duracao'], meta['fps'], cor, cfg.get('legenda', True), cfg.get('rotulos', True), cfg.get('lado'), cfg.get('marca')).poe(im, i); im.save(saida, quality=93)
