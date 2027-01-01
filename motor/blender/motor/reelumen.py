"""REELUMEN BLENDER: o motor. Roda dentro do Blender, no Colab, e desenha com Cycles (ray tracing de verdade).

Um filme é projetos/<nome>/filme.py com uma função criar(F). Medidas em metros, Z para cima, frente em -Y.
Tudo que se move é função do tempo t, em segundos. O motor chama atualiza(t) em cada quadro, transforma o
resultado em animação do Blender e só depois desenha. É por isso que o borrão de movimento sai certo.
"""
import hashlib, json, math, os, random, re, sys, time, urllib.request
from pathlib import Path
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ACERVO = Path(os.environ.get('REELUMEN_ACERVO', '/content/acervo'))
VERSAO = 2  # aumente quando mudar o desenho de um jeito que a cena não mostra (amostragem, luz do motor): refaz todos os planos
PH = 'https://dl.polyhaven.org/file/ph-assets'  # texturas, céus e plantas CC0 (uso livre)

# ---------- curvas de tempo ----------
def lim(x, a=0., b=1.): return min(b, max(a, x))
def mix(a, b, k): return a + (b - a) * k
def mix3(a, b, k): return tuple(mix(x, y, k) for x, y in zip(a, b))
def suave(x): x = lim(x); return x * x * x * (x * (x * 6 - 15) + 10)
def cai(x): x = lim(x); return x * x                       # queda: acelera
def sai(x): return 1 - (1 - lim(x)) ** 4                   # chega rápido e freia
def passo(t, a, b, f=suave): return f(lim((t - a) / (b - a)))
def mola(t, freq=6, amort=7): return 0 if t < 0 else math.exp(-amort * t) * math.sin(freq * 2 * math.pi * t)
def acaso(semente): return random.Random(semente)          # sorteio que sempre dá o mesmo resultado

def cor(c, a=1.):
    """'#rrggbb' ou (r, g, b) linear -> cor linear do Blender"""
    if isinstance(c, str):
        c = c.lstrip('#'); q = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in q]
    return (*c[:3], a)

AVISOS = []
def avisa(x): AVISOS.append(x); print(x, flush=True)

def baixa(url, destino):
    """baixa uma vez e guarda. Devolve None se não der: quem chama segue sem a foto."""
    d = ACERVO / destino
    if d.exists(): return d
    d.parent.mkdir(parents=True, exist_ok=True); t = d.with_name(f'{d.name}.{os.getpid()}.tmp'); vez = d.with_name(d.name + '.vez')
    while not d.exists():  # vários Blenders dividem o filme: um baixa e os outros esperam
        try: os.close(os.open(vez, os.O_CREAT | os.O_EXCL)); d.exists() and vez.unlink(missing_ok=True); break
        except FileExistsError:
            try: velho = time.time() - vez.stat().st_mtime > 150
            except OSError: continue
            if velho: vez.unlink(missing_ok=True)  # quem baixava parou no meio
            time.sleep(.3)
        except PermissionError: time.sleep(.3)  # no Windows, o arquivo ainda está sendo apagado
    if d.exists(): return d
    for url in (url if isinstance(url, list) else [url] * 3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r, open(t, 'wb') as f:
                while b := r.read(1 << 20): f.write(b)
            t.replace(d); vez.unlink(missing_ok=True); return d
        except Exception as e: erro = e
    vez.unlink(missing_ok=True); t.unlink(missing_ok=True); avisa(f'AVISO não baixou {url}: {erro}'); return None

# ---------- materiais: foto = textura escaneada; tam = quantos metros a foto cobre ----------
MATS = {
    'pedra': dict(foto='rock_boulder_dry', tam=1.6, relevo=.8, varia=.22), 'rocha': dict(foto='rock_face', tam=3, relevo=1), 'pedra_lavrada': dict(foto='medieval_blocks_02', tam=2.4), 'arenito': dict(foto='large_sandstone_blocks_01', tam=2.4),
    'muro': dict(foto='castle_wall_slates', tam=2.4), 'tijolo': dict(foto='red_brick_03', tam=1.6), 'calcada': dict(foto='cobblestone_floor_04', tam=2), 'concreto': dict(foto='concrete_wall_008', tam=2.4), 'piso': dict(foto='concrete_floor_worn_001', tam=3), 'reboco': dict(foto='plaster_grey_04', tam=2),
    'madeira': dict(foto='rough_wood', tam=1.2, varia=.2), 'tabuas': dict(foto='weathered_brown_planks', tam=1.8), 'madeira_escura': dict(foto='dark_wood', tam=1.2), 'madeira_lisa': dict(foto='oak_veneer_01', tam=1.2), 'casca': dict(foto='bark_brown_02', tam=.8), 'marmore': dict(foto='marble_01', tam=1.5, relevo=.1),
    'telha': dict(foto='clay_roof_tiles_02', tam=2), 'ardosia': dict(foto='roof_slates_02', tam=2), 'asfalto': dict(foto='asphalt_02', tam=3), 'jeans': dict(foto='denim_fabric', tam=.4),
    'terra': dict(foto='brown_mud_02', tam=2.5), 'terra_folhas': dict(foto='brown_mud_leaves_01', tam=2.5), 'floresta': dict(foto='forrest_ground_01', tam=3), 'grama': dict(foto='leafy_grass', tam=2.5), 'grama_rala': dict(foto='sparse_grass', tam=3), 'pedregulho': dict(foto='rocks_ground_05', tam=2.5), 'cascalho': dict(foto='sandy_gravel_02', tam=2), 'areia': dict(foto='sand_01', tam=2.5), 'praia': dict(foto='coast_sand_01', tam=3), 'neve': dict(foto='snow_02', tam=3),
    'ferrugem': dict(foto='rusty_metal_02', tam=1.2, metal=.6), 'chapa': dict(foto='metal_plate', tam=1, metal=1), 'metal_verde': dict(foto='green_metal_rust', tam=1.5, metal=.5), 'metal_azul': dict(foto='blue_metal_plate', tam=1.5, metal=.5),
    'aco': dict(cor='#b4bac0', metal=1, aspereza=.28, risco=.25), 'ferro': dict(cor='#5b6066', metal=1, aspereza=.42, risco=.4), 'cromo': dict(cor='#e8eaec', metal=1, aspereza=.05), 'ouro': dict(cor='#e0a53a', metal=1, aspereza=.18), 'cobre': dict(cor='#c4703f', metal=1, aspereza=.25, risco=.2), 'latao': dict(cor='#d1a552', metal=1, aspereza=.24, risco=.2),
    'vidro': dict(cor='#f2fbf8', aspereza=.0, vidro=1), 'plastico': dict(cor='#c9ccd0', aspereza=.35), 'borracha': dict(cor='#17181a', aspereza=.85, risco=.3), 'pintura': dict(cor='#b03a2a', aspereza=.3, verniz=1), 'branco': dict(cor='#dedcd6', aspereza=.6), 'preto': dict(cor='#101114', aspereza=.45), 'corte': dict(cor='#c23a22', aspereza=.5),
}
# hora: [céu fotografado, força do céu, [cor, força, tamanho] do sol, exposição]
HORAS = {
    'dia': ['kloofendal_48d_partly_cloudy_puresky', 1., ['#fff3e0', 3.2, 1.2], 0.], 'limpo': ['kloofendal_43d_clear_puresky', 1., ['#fff1dc', 3.6, .8], 0.], 'tarde': ['syferfontein_0d_clear_puresky', 1., ['#ffd9a8', 3.6, 1.2], 0.],
    'entardecer': ['belfast_sunset_puresky', 1., ['#ffb877', 4., 1.6], .45], 'por_do_sol': ['qwantani_sunset_puresky', 1., ['#ff9a55', 3., 2.], .2], 'nublado': ['kloofendal_overcast_puresky', 1.2, ['#e8eef5', .5, 15.], .1],
    'noite': ['qwantani_moonrise_puresky', .12, ['#9db8ff', .5, 1.5], .6], 'estudio': ['studio_small_09', .9, ['#ffffff', 0., 5.], 0.],
}
PLANTAS = {  # escala 1 = tamanho real
    'grama': ['grass_medium_01'], 'grama_baixa': ['grass_bermuda_01'], 'arbusto': ['shrub_02', 'shrub_04'], 'moita': ['shrub_01', 'shrub_03'], 'samambaia': ['fern_02'], 'arvore': ['island_tree_01'], 'arvore_pequena': ['quiver_tree_01'], 'flor': ['dandelion_01', 'celandine_01'],
    'pinheiro': ['fir_sapling_medium'], 'pedras': ['rock_moss_set_01', 'rock_moss_set_02'], 'pedregulho': ['boulder_01', 'namaqualand_boulder_02'], 'galhos': ['dry_branches_medium_01'], 'tronco': ['dead_tree_trunk'],
}

# ---------- tempos tirados da voz ----------
import unicodedata
_limpo = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
class Tempos:
    """T.palavra('fecha')  T.palavra('motor', 2)  T.frase(3)['inicio']  T.duracao"""
    def __init__(self, pasta, fps):
        le = lambda n: json.loads((pasta / f'{n}.json').read_text('utf8')); self.P, self.F = le('palavras'), le('frases'); self.duracao = math.ceil((self.F[-1]['fim'] + .35) * fps) / fps
    def palavra(self, p, vez=1):
        a = [x for x in self.P if _limpo(x['palavra']) == _limpo(p)]
        if len(a) < vez: raise SystemExit(f'ERRO A palavra "{p}" ({vez}ª vez) não está na narração')
        return a[vez - 1]['inicio']
    def frase(self, n):
        if not 1 <= n <= len(self.F): raise SystemExit(f'ERRO Não existe a frase {n}; são {len(self.F)}')
        return self.F[n - 1]

class Plano(dict):
    """um plano de câmera: pos e olha são (x, y, z) ou [começo, fim]; pos/olha também podem ser função de u (0 a 1)"""
    __getattr__ = dict.__getitem__

class Filme:
    def __init__(self, pasta, cfg):
        self.pasta, self.cfg, self.fps, self.W, self.H = Path(pasta), cfg, cfg['fps'], cfg['W'], cfg['H']; self.T = Tempos(self.pasta, self.fps)
        self.cena = bpy.context.scene; self.planos, self.textos, self.sons, self.animados, self.anexos = [], [], [], [], []; self.lotes = {}; self.atualiza = lambda t: None; self._mat, self._img, self._planta, self._base = {}, {}, {}, {}; self.exposicao = 0.; self._filhos = None
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        self.deposito = bpy.data.collections.new('deposito')  # moldes de planta: existem, mas não aparecem
        c = bpy.data.cameras.new('camera'); self.cam = bpy.data.objects.new('camera', c); self.cena.collection.objects.link(self.cam); self.cena.camera = self.cam; self.cam.rotation_mode = 'QUATERNION'; c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.clip_start, c.clip_end = .02, 6000

    # ---------- planos ----------
    def monta_planos(self, lista):
        """um plano por frase. dict(pos=, olha=, fov=40, abertura=.02, foco=None, frases=1, tremor=0). O corte cai um pouco antes da fala."""
        k, r = 0, []
        for p in lista:
            if k >= len(self.T.F): raise SystemExit(f'ERRO Há mais planos do que frases ({len(self.T.F)})')
            r.append(Plano(dict(fov=40, abertura=.02, foco=None, tremor=0, sobe=.06, ritmo=.5), **p, a=self.T.F[k]['inicio'] - .08 if k else 0.)); k += p.get('frases', 1)
        if k != len(self.T.F): raise SystemExit(f'ERRO Os planos cobrem {k} frases e a narração tem {len(self.T.F)}')
        for i, p in enumerate(r): p['z'] = r[i + 1]['a'] if i + 1 < len(r) else self.T.duracao + .01
        self.planos = r; return r
    def plano(self, t):
        """(número do plano a partir de 0, quanto dele já passou de 0 a 1)"""
        n = next((i for i, p in enumerate(self.planos) if t < p.z), len(self.planos) - 1); p = self.planos[n]; return n, lim((t - p.a) / (p.z - p.a))
    def _camera(self, t):
        n, u = self.plano(t); p = self.planos[n]; k = mix(u, suave(u), p.ritmo)
        def v(x): return Vector(x(k)) if callable(x) else Vector(mix3(x[0], x[1], k)) if hasattr(x[0], '__len__') else Vector(x)
        pos, olha = v(p.pos), v(p.olha); f = v(p.foco) if p.foco else olha; fov = mix(*p.fov, k) if hasattr(p.fov, '__len__') else p.fov
        if p.tremor: pos += Vector((math.sin(t * 13.1) + math.sin(t * 7.3), math.sin(t * 11.7), math.sin(t * 9.1) + math.sin(t * 17.3))) * p.tremor * .5
        q = (olha - pos).to_track_quat('-Z', 'Y'); lente = 12 / math.tan(math.radians(fov) / 2)
        return pos, q, lente, max(.05, (f - pos).dot(q @ Vector((0, 0, -1)))), max(.05, lente / 1000 / (2 * max(p.abertura, 1e-5))), -p.sobe / 2, fov, p.sobe

    # ---------- materiais ----------
    def _foto(self, nome, mapa, dado):
        ch = (nome, mapa)
        if ch not in self._img:
            r = '2k' if self.cfg['H'] >= 1000 else '1k'; f = baixa(f'{PH}/Textures/jpg/{r}/{nome}/{nome}_{mapa}_{r}.jpg', f'tex/{nome}_{mapa}_{r}.jpg'); im = bpy.data.images.load(str(f)) if f else None
            if im and dado: im.colorspace_settings.name = 'Non-Color'
            self._img[ch] = im
        return self._img[ch]
    def mat(self, nome, **muda):
        """material pronto, com ajustes: F.mat('pedra', tinta='#cf9a4a', tam=2). Opções: cor, tinta (tinge a foto), metal, aspereza, foto, tam, relevo, varia (diferença entre peças), vidro, verniz, brilho (luz própria), risco"""
        ch = json.dumps([nome, muda], sort_keys=True, default=str)
        if ch in self._mat: return self._mat[ch]
        if nome not in MATS: raise SystemExit(f'ERRO material "{nome}" não existe. Use: {", ".join(MATS)}')
        k = {**dict(cor=None, tinta=None, metal=0, aspereza=None, foto=None, tam=1.5, relevo=.6, varia=.1, vidro=0, verniz=0, brilho=0, risco=0), **MATS[nome], **muda}
        m = bpy.data.materials.new(nome); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; E = b.inputs; tc = N.new('ShaderNodeTexCoord'); oi = N.new('ShaderNodeObjectInfo'); val = None
        def no(tipo, liga=None, **p):
            x = N.new(tipo); [setattr(x, a, c) for a, c in p.items()]
            for a, c in (liga or {}).items(): L.new(c, x.inputs[a]) if isinstance(c, bpy.types.NodeSocket) else setattr(x.inputs[a], 'default_value', c)
            return x
        sal = no('ShaderNodeVectorMath', {0: oi.outputs['Random'], 1: (37., 53., 71.)}, operation='MULTIPLY'); ve = no('ShaderNodeVectorMath', {0: tc.outputs['Object'], 1: sal.outputs[0]}, operation='ADD')  # cada peça lê outro pedaço da foto
        fotos = {q: self._foto(k['foto'], q, q != 'diff') for q in ('diff', 'rough', 'disp')} if k['foto'] else {}
        E['Metallic'].default_value = k['metal']; E['Transmission Weight'].default_value = k['vidro']; E['Coat Weight'].default_value = k['verniz']
        if fotos.get('diff'):
            mp = no('ShaderNodeMapping', {'Vector': ve.outputs[0], 'Scale': (1 / k['tam'],) * 3}); im = {q: no('ShaderNodeTexImage', {'Vector': mp.outputs[0]}, image=i, projection='BOX', projection_blend=.25) for q, i in fotos.items() if i}; val = im['diff'].outputs[0]
            if k['tinta'] or k['cor']: val = no('ShaderNodeMix', {0: .75, 6: val, 7: cor([min(1.6, x * 2.2) for x in cor(k['tinta'] or k['cor'])[:3]])}, data_type='RGBA', blend_type='MULTIPLY', clamp_result=False).outputs[2]
            if 'rough' in im and k['aspereza'] is None: L.new(im['rough'].outputs[0], E['Roughness'])
            if 'disp' in im and k['relevo']: L.new(no('ShaderNodeBump', {'Height': im['disp'].outputs[0], 'Strength': k['relevo'], 'Distance': k['tam'] * .035}).outputs[0], E['Normal'])
        else: val = no('ShaderNodeRGB'); val.outputs[0].default_value = cor(k['cor'] or '#8d8d8d'); val = val.outputs[0]
        if k['aspereza'] is not None: E['Roughness'].default_value = k['aspereza']
        if k['varia'] and not k['vidro']:  # brilho um pouco diferente em cada peça
            r = no('ShaderNodeMapRange', {0: oi.outputs['Random'], 3: 1 - k['varia'], 4: 1 + k['varia']}); val = no('ShaderNodeHueSaturation', {'Value': r.outputs[0], 'Color': val}).outputs[0]
        if k['risco']:  # metal usado: manchas de aspereza e riscos finos
            a = no('ShaderNodeTexNoise', {'Vector': no('ShaderNodeMapping', {'Vector': ve.outputs[0], 'Scale': (3, 3, 40)}).outputs[0], 'Scale': 4, 'Detail': 8}); r = no('ShaderNodeMapRange', {0: a.outputs[0], 1: .3, 2: .7, 3: max(.02, (k['aspereza'] or .3) * (1 - k['risco'])), 4: min(1, (k['aspereza'] or .3) * (1 + 1.4 * k['risco']))}); L.new(r.outputs[0], E['Roughness']); L.new(no('ShaderNodeBump', {'Height': a.outputs[0], 'Strength': .12, 'Distance': .002}).outputs[0], E['Normal'])
        L.new(val, E['Base Color'])
        if k['brilho']: L.new(val, E['Emission Color']); E['Emission Strength'].default_value = k['brilho']
        if k['vidro']: E['IOR'].default_value = 1.45
        self._mat[ch] = m; return m
    def _m(self, m): return self.mat(m) if isinstance(m, str) else m

    # ---------- formas ----------
    def poe(self, nome, malha, mat=None, pos=(0, 0, 0), rot=(0, 0, 0), chanfro=0, macio=False):
        o = bpy.data.objects.new(nome, malha); self.cena.collection.objects.link(o); o.location = pos; o.rotation_euler = [math.radians(x) for x in rot]
        for m in (mat if isinstance(mat, (list, tuple)) else [mat] if mat else []): malha.materials.append(self._m(m))
        if chanfro: b = o.modifiers.new('chanfro', 'BEVEL'); b.width = chanfro; b.segments = 3; b.limit_method = 'ANGLE'; b.harden_normals = False
        if macio or chanfro: malha.shade_smooth()
        if chanfro: o.modifiers.new('normais', 'WEIGHTED_NORMAL').keep_sharp = True
        return o
    def malha(self, nome, verts, faces, mat=None, **k):
        m = bpy.data.meshes.new(nome); m.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); m.validate(); m.update(); return self.poe(nome, m, mat, **k)
    def _bm(self, nome, faz, mat, k):
        import bmesh
        b = bmesh.new(); faz(bmesh, b); bmesh.ops.recalc_face_normals(b, faces=b.faces); m = bpy.data.meshes.new(nome); b.to_mesh(m); b.free(); return self.poe(nome, m, mat, **k)
    def caixa(self, nome, tam, mat=None, chanfro=.012, **k):
        def faz(bm, b): bm.ops.create_cube(b, size=1); bm.ops.scale(b, vec=tam, verts=b.verts)
        return self._bm(nome, faz, mat, dict(chanfro=chanfro, **k))
    def cilindro(self, nome, raio, altura, mat=None, raio2=None, lados=64, eixo='z', chanfro=.008, **k):
        def faz(bm, b): bm.ops.create_cone(b, cap_ends=True, segments=lados, radius1=raio, radius2=raio if raio2 is None else raio2, depth=altura); eixo != 'z' and bm.ops.rotate(b, matrix=Matrix.Rotation(math.pi / 2, 3, 'Y' if eixo == 'x' else 'X'), verts=b.verts)
        return self._bm(nome, faz, mat, dict(chanfro=chanfro, **k))
    def esfera(self, nome, raio, mat=None, **k):
        return self._bm(nome, lambda bm, b: bm.ops.create_uvsphere(b, u_segments=64, v_segments=32, radius=raio), mat, dict(macio=True, **k))
    def torno(self, nome, perfil, mat=None, lados=96, chanfro=0, **k):
        """gira um perfil [(raio, z), ...] em volta de Z"""
        v = [(r * math.cos(2 * math.pi * i / lados), r * math.sin(2 * math.pi * i / lados), z) for i in range(lados) for r, z in perfil]; n = len(perfil); f = [(i * n + j, (i + 1) % lados * n + j, (i + 1) % lados * n + j + 1, i * n + j + 1) for i in range(lados) for j in range(n - 1)]
        o = self.malha(nome, v, f, mat, macio=True, **k); w = o.modifiers.new('solda', 'WELD'); w.merge_threshold = 1e-5; o.data.set_sharp_from_angle(angle=math.radians(35)); return o
    def extruda(self, nome, contorno, espessura, mat=None, eixo='y', chanfro=.01, **k):
        """placa com o contorno [(x, z), ...], com espessura em Y (ou eixo 'x' / 'z')"""
        n = len(contorno); e = espessura / 2; p = {'y': lambda a, b, c: (a, c, b), 'x': lambda a, b, c: (c, a, b), 'z': lambda a, b, c: (a, b, c)}[eixo]; v = [p(a, b, s * e) for s in (-1, 1) for a, b in contorno]; f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        o = self.malha(nome, v, f, mat, chanfro=chanfro, **k); import bmesh
        b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
    def tubo(self, nome, pontos, raio, mat=None, **k):
        """cano, cabo ou corda passando pelos pontos"""
        c = bpy.data.curves.new(nome, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = raio; c.bevel_resolution = 8; c.resolution_u = 16; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pontos) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(pontos))
        for p, q in zip(s.points, pontos): p.co = (*q, 1)
        return self.poe(nome, c, mat, **k)
    def texto3d(self, nome, texto, altura, mat=None, fundo=.05, **k):
        c = bpy.data.curves.new(nome, 'FONT'); c.body = texto; c.size = altura; c.extrude = fundo; c.bevel_depth = .008; c.align_x = c.align_y = 'CENTER'; return self.poe(nome, c, mat, **{'rot': (90, 0, 0), **k})
    def corta(self, alvo, faca, some=True):
        """tira de alvo o volume de faca (furo, janela, corte ao meio)"""
        m = alvo.modifiers.new('corte', 'BOOLEAN'); m.object = faca; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; alvo.modifiers.move(len(alvo.modifiers) - 1, 0); faca.hide_render = some; faca.display_type = 'WIRE'; return alvo
    def grupo(self, nome, filhos, pos=(0, 0, 0)):
        """junta peças: mover o grupo move todas"""
        g = bpy.data.objects.new(nome, None); self.cena.collection.objects.link(g); g.location = pos
        for f in filhos: f.parent = g
        return g
    def mostra(self, alvo, sim=True):
        for o in alvo if isinstance(alvo, (list, tuple)) else [alvo]:
            o.hide_render = not sim; f = o.children if self._filhos is None else self._filhos.get(o)  # o.children varre a cena toda: durante a animação usa a lista pronta
            if f: self.mostra(list(f), sim)

    # ---------- arquivos ----------
    def _acha(self, arq):
        for d in (self.pasta, self.pasta / 'modelos', Path(os.environ.get('REELUMEN_MODELOS', '/content/rb/arquivos')), Path('/content/rb/arquivos')):
            if (d / arq).exists(): return d / arq
        raise SystemExit(f'ERRO não achei o arquivo {arq}')
    def modelo(self, arq, veste=None):
        """abre um .glb ou .blend. Devolve {nome da peça: objeto}. veste={'material do arquivo': F.mat(...)} troca os materiais"""
        f = self._acha(arq); antes = set(bpy.data.objects)
        if f.suffix == '.blend':
            with bpy.data.libraries.load(str(f)) as (de, para): para.objects = de.objects
            for o in para.objects: o and self.cena.collection.objects.link(o)
        else: bpy.ops.import_scene.gltf(filepath=str(f))
        novos = [o for o in bpy.data.objects if o not in antes and o.type not in ('CAMERA', 'LIGHT')]
        for o in novos:
            o.rotation_mode = 'XYZ'
            for s in o.material_slots:
                n = s.material and s.material.name.split('.')[0]
                if veste and n in veste: s.link = 'OBJECT'; s.material = self._m(veste[n])
        return {o.name.split('.')[0] if o.name[-4:-3] == '.' else o.name: o for o in novos}
    def planta(self, tipo):
        """moldes escaneados (CC0) para F.espalha. Tipos: """
        if tipo in self._planta: return self._planta[tipo]
        r = []
        for n in PLANTAS.get(tipo, [tipo]):
            d = f'mod/{n}'; g = baixa(f'{PH}/Models/gltf/1k/{n}/{n}_1k.gltf', f'{d}/{n}_1k.gltf')
            if not g: continue
            j = json.loads(g.read_text()); ok = all([baixa([f'{PH}/Models/gltf/{q}/{n}/{b["uri"]}' for q in ('8k', '4k', '2k', '1k', '16k')], f'{d}/{b["uri"]}') for b in j['buffers']] + [baixa(f'{PH}/Models/{Path(i["uri"]).suffix[1:]}/1k/{n}/{Path(i["uri"]).name}', f'{d}/{i["uri"]}') for i in j['images']])
            if not ok: continue
            antes = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(g))
            for o in [o for o in bpy.data.objects if o not in antes]:
                if o.type != 'MESH' or re.search(r'LOD[1-9]', o.name): bpy.data.objects.remove(o); continue
                mw = o.matrix_world.copy(); mw.translation = (0, 0, 0); o.parent = None; o.data.transform(mw); o.matrix_world = Matrix()
                for c in list(o.users_collection): c.objects.unlink(o)
                self.deposito.objects.link(o); r.append(o)
                if tipo not in ('pedras', 'pedregulho', 'galhos', 'tronco'): [self._folha(q.material) for q in o.material_slots if q.material and not re.search('bark|trunk|branch', q.material.name)]
        if not r: avisa(f'AVISO sem o modelo de planta {tipo}')
        self._planta[tipo] = r; return r
    def _folha(self, m):
        """folha fina: a luz atravessa, senão o capim contra o sol fica preto"""
        N, L = m.node_tree.nodes, m.node_tree.links; b = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None); s = next((n for n in N if n.type == 'OUTPUT_MATERIAL'), None)
        if not b or not s or 'folha' in N: return
        c = b.inputs['Base Color']; g = N.new('ShaderNodeHueSaturation'); g.inputs['Value'].default_value = 2.3; t = N.new('ShaderNodeBsdfTranslucent'); x = N.new('ShaderNodeMixShader'); x.name = 'folha'; x.inputs[0].default_value = .45
        if c.links: L.new(c.links[0].from_socket, g.inputs['Color'])
        else: g.inputs['Color'].default_value = c.default_value
        L.new(g.outputs[0], c); L.new(g.outputs[0], t.inputs[0]); a = b.inputs['Alpha']; L.new(b.outputs[0], x.inputs[1])
        if a.links: v = N.new('ShaderNodeBsdfTransparent'); y = N.new('ShaderNodeMixShader'); L.new(a.links[0].from_socket, y.inputs[0]); L.new(v.outputs[0], y.inputs[1]); L.new(t.outputs[0], y.inputs[2]); L.new(y.outputs[0], x.inputs[2])
        else: L.new(t.outputs[0], x.inputs[2])
        L.new(x.outputs[0], s.inputs[0])
    def sorteia(self, n, dentro, raio, tam=(.8, 1.2), alt=lambda x, y: 0, aceita=lambda x, y: True, centro=(0, 0), semente=1, inclina=6):
        """n lugares sorteados num anel em volta do centro: [(posição, giro, escala)]"""
        s = acaso(semente); r = []
        for _ in range(n * 12):
            if len(r) >= n: break
            a, d = s.random() * 2 * math.pi, math.sqrt(dentro ** 2 + (raio ** 2 - dentro ** 2) * s.random()); x, y = centro[0] + math.cos(a) * d, centro[1] + math.sin(a) * d; sorte = (s.random(), s.random(), s.random(), s.random())
            if aceita(x, y): i = math.radians(inclina); r.append(((x, y, alt(x, y)), ((sorte[0] - .5) * i, (sorte[1] - .5) * i, sorte[2] * 6.2832), mix(*tam, sorte[3] ** 1.5)))
        return r
    def espalha(self, moldes, lugares, semente=1):
        """repete os moldes nos lugares sem gastar memória: serve para milhares de folhas de grama. moldes = tipo de PLANTAS ou lista de objetos"""
        if isinstance(moldes, str): moldes = self.planta(moldes)
        s = acaso(semente); lotes = [[] for _ in moldes]; [s.choice(lotes).append(l) for l in lugares] if moldes else None; r = []
        for o, lote in zip(moldes, lotes):
            if not lote: continue
            v, f = [], []
            for pos, rot, e in lote:  # uma face quadrada de lado e: o Blender pendura uma cópia do molde em cada face
                q = Euler(rot).to_matrix(); p = Vector(pos); h = e / 2; f.append(tuple(range(len(v), len(v) + 4))); v += [p + q @ Vector(c) for c in ((-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0))]
            c = o.copy(); self.cena.collection.objects.link(c); pai = self.malha('lugares_' + o.name, v, f); c.parent = pai; pai.instance_type = 'FACES'; pai.use_instance_faces_scale = True; pai.show_instancer_for_render = False; r.append(pai)
        return r

    # ---------- lugar ----------
    def ceu(self, hora='dia', sol=(-40, None), forca=1., forca_sol=1., girar=0):
        """céu fotografado + sol. sol=(direção em graus: 0 = vem de +X, 90 = de +Y (fundo), -90 = da câmera; altura em graus ou None para a do céu)"""
        if hora not in HORAS: raise SystemExit(f'ERRO hora "{hora}" não existe. Use: {", ".join(HORAS)}')
        nome, fc, (cs, fs, tam), ex = HORAS[hora]; w = bpy.data.worlds.new('ceu'); self.cena.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']; r = '4k' if hora != 'estudio' else '2k'
        f = baixa(f'{PH}/HDRIs/hdr/{r}/{nome}_{r}.hdr', f'hdr/{nome}_{r}.hdr'); az, el = math.radians(sol[0]), 35.; self.exposicao = ex
        if f:
            im = bpy.data.images.load(str(f)); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::4, ::4, :3]; lum = a @ np.array([.2126, .7152, .0722], np.float32); h, l = lum.shape
            lat = (np.arange(h) + .5) / h * math.pi - math.pi / 2; peso = np.cos(lat)[:, None] * (lat > 0)[:, None]; media = float((np.minimum(lum, np.median(lum[h // 2:]) * 8) * peso).sum() / (peso.sum() * l)); y, x = np.unravel_index(np.argmax(np.where(lat[:, None] > 0, lum, 0)), lum.shape); teta = -((x + .5) / l - .5) * 2 * math.pi; el = max(4., math.degrees(lat[y]))
            tc, mp, tx = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'), N.new('ShaderNodeTexEnvironment'); tx.image = im; mp.inputs['Rotation'].default_value[2] = teta - az + math.radians(girar); L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], tx.inputs[0]); L.new(tx.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .75 / max(media, 1e-4) * fc * forca
        else: bg.inputs[0].default_value = (.35, .5, .8, 1); bg.inputs[1].default_value = fc * forca
        if sol[1] is not None: el = sol[1]
        e = math.radians(el); self.dir_sol = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e)))
        if fs * forca_sol > 0: self.sol = self.luz('sol', 'SUN', (0, 0, 30), fs * forca_sol, cs, tam); self.sol.rotation_mode = 'QUATERNION'; self.sol.rotation_quaternion = self.dir_sol.to_track_quat('Z', 'Y')
    def luz(self, nome, tipo, pos, forca, tinta='#ffffff', tam=1., olha=None):
        """tipo: SUN (tam em graus), AREA (tam em metros), POINT ou SPOT. forca em watts, menos no SUN"""
        l = bpy.data.lights.new(nome, tipo); l.energy = forca; l.color = cor(tinta)[:3]; o = bpy.data.objects.new(nome, l); self.cena.collection.objects.link(o); o.location = pos
        if tipo == 'SUN': l.angle = math.radians(tam)
        elif tipo == 'AREA': l.size = tam
        else: l.shadow_soft_size = tam
        if olha: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(olha) - Vector(pos)).to_track_quat('-Z', 'Y')
        return o
    def estudio(self, fundo='#8b939c', chao=None):
        """fundo infinito liso com três luzes, para objeto isolado"""
        self.ceu('estudio', forca=.6); n = 24; perfil = [(-30, 0), (8, 0)] + [(8 + 6 * math.sin(i / n * math.pi / 2), 6 - 6 * math.cos(i / n * math.pi / 2)) for i in range(1, n + 1)] + [(14, 40)]
        self.malha('fundo', [(x, y, z) for x in (-60, 60) for y, z in perfil], [(i, i + 1, i + 1 + len(perfil), i + len(perfil)) for i in range(len(perfil) - 1)], chao or self.mat('branco', cor=fundo, varia=0, aspereza=.55), macio=True)
        self.luz('chave', 'AREA', (-4, -5, 6), 700, '#fff0dc', 3, (0, 0, 1)); self.luz('contra', 'AREA', (4, 4, 5), 500, '#bcd4ff', 2, (0, 0, 1)); self.luz('enche', 'AREA', (6, -4, 3), 150, '#ffffff', 4, (0, 0, 1))
    def terreno(self, alt=lambda x, y: 0, mat='grama', mat2='terra', mistura=None, tam=300, res=420, manchas=.3, tinta=None, tinta2=None):
        """chão que segue alt(x, y), mais detalhado perto da origem. tinta e tinta2 colorem as fotos. mistura(x, y, z) de 0 (mat) a 1 (mat2)"""
        e = [math.copysign((abs(u) ** 2.2) * tam / 2, u) for u in np.linspace(-1, 1, res)]; v = [(x, y, alt(x, y)) for y in e for x in e]; f = [(j * res + i, j * res + i + 1, (j + 1) * res + i + 1, (j + 1) * res + i) for j in range(res - 1) for i in range(res - 1)]
        o = self.malha('terreno', v, f, macio=True); k1, k2 = ({**MATS[m]} for m in (mat, mat2)); at = o.data.attributes.new('mistura', 'FLOAT', 'POINT'); at.data.foreach_set('value', [lim(mistura(*p)) if mistura else 0. for p in v])
        m = bpy.data.materials.new('terreno'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; g = N.new('ShaderNodeNewGeometry'); mk = N.new('ShaderNodeAttribute'); mk.attribute_name = 'mistura'; saida = []
        ru = N.new('ShaderNodeTexNoise'); ru.inputs['Scale'].default_value = .9; ru.inputs['Detail'].default_value = 6; L.new(g.outputs['Position'], ru.inputs['Vector'])
        md = N.new('ShaderNodeMath'); md.operation = 'ADD'; L.new(mk.outputs['Fac'], md.inputs[0]); q = N.new('ShaderNodeMapRange'); L.new(ru.outputs[0], q.inputs[0]); q.inputs[1].default_value, q.inputs[2].default_value, q.inputs[3].default_value, q.inputs[4].default_value = .3, .7, -.35, .35; L.new(q.outputs[0], md.inputs[1]); fx = N.new('ShaderNodeMapRange'); L.new(md.outputs[0], fx.inputs[0]); fx.inputs[1].default_value, fx.inputs[2].default_value = .35, .65  # borda irregular entre os dois chãos
        for k, tt in ((k1, tinta), (k2, tinta2)):
            mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / k['tam'],) * 3; L.new(g.outputs['Position'], mp.inputs[0]); s = []
            for q_ in ('diff', 'rough', 'disp'): i = N.new('ShaderNodeTexImage'); i.image = self._foto(k['foto'], q_, q_ != 'diff'); i.projection = 'BOX'; i.projection_blend = .3; L.new(mp.outputs[0], i.inputs[0]); s.append(i.outputs[0])
            if tt: x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .8; L.new(s[0], x.inputs[6]); x.inputs[7].default_value = cor([min(1.6, q * 3) for q in cor(tt)[:3]]); s[0] = x.outputs[2]
            saida.append(s)
        r = []
        for a, c in zip(*saida): x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(fx.outputs[0], x.inputs[0]); L.new(a, x.inputs[6]); L.new(c, x.inputs[7]); r.append(x.outputs[2])
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .07; n2.inputs['Detail'].default_value = 5; L.new(g.outputs['Position'], n2.inputs['Vector']); mr = N.new('ShaderNodeMapRange'); L.new(n2.outputs[0], mr.inputs[0]); mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = .3, .7, 1 - manchas, 1 + manchas
        hs = N.new('ShaderNodeHueSaturation'); L.new(mr.outputs[0], hs.inputs['Value']); L.new(r[0], hs.inputs['Color']); L.new(hs.outputs[0], b.inputs['Base Color']); L.new(r[1], b.inputs['Roughness']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = .08; L.new(r[2], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
        o.data.materials.append(m); return o
    def agua(self, tam=(10, 200), z=0., cor_='#5f8f86', onda=.35, pos=(0, 0), fundo=2.):
        """água que reflete e deixa ver o fundo, com ondinhas que andam sozinhas. fundo = metros até ela ficar opaca"""
        x, y = tam[0] / 2, tam[1] / 2; o = self.malha('agua', [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [(0, 1, 2, 3)], pos=(*pos, z)); m = bpy.data.materials.new('agua'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; g = N.new('ShaderNodeNewGeometry')
        b.inputs['Base Color'].default_value = cor(cor_); b.inputs['Roughness'].default_value = .03; b.inputs['IOR'].default_value = 1.33; b.inputs['Transmission Weight'].default_value = lim(fundo / 2.5, 0, .95); alturas = []
        for esc, vel, f in ((1.1, .35, 1.), (4.2, .8, .35)):
            n = N.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = esc; n.inputs['Detail'].default_value = 3; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, .55, 1); L.new(g.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector']); self.anima(n.inputs['W'], 'default_value', lambda t, v=vel: t * v); u = N.new('ShaderNodeMath'); u.operation = 'MULTIPLY'; u.inputs[1].default_value = f; L.new(n.outputs[0], u.inputs[0]); alturas.append(u.outputs[0])
        s = N.new('ShaderNodeMath'); s.operation = 'ADD'; L.new(alturas[0], s.inputs[0]); L.new(alturas[1], s.inputs[1]); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = onda; bp.inputs['Distance'].default_value = .12; L.new(s.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
        lp, tr, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader'); tr.inputs[0].default_value = cor(cor_); L.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0]); o.data.materials.append(m); return o
    def neblina(self, densidade=.004, tinta='#cfd8e2', tam=400, altura=40):
        """ar com volume: raios de sol e profundidade. Deixa o desenho mais lento"""
        o = self.caixa('neblina', (tam, tam, altura), pos=(0, 0, altura / 2 - 2), chanfro=0); m = bpy.data.materials.new('neblina'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF']); v = N.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value = densidade; v.inputs['Color'].default_value = cor(tinta); v.inputs['Anisotropy'].default_value = .4; L.new(v.outputs[0], N['Material Output'].inputs['Volume']); o.data.materials.append(m); return o

    # ---------- efeitos ----------
    def fumaca(self, pos, inicio, dura=2., tam=1., denso=4., tinta='#b8aa94', sobe=.4, fogo=0., semente=1, achata=1.):
        """nuvem com volume de verdade: poeira de impacto, fumaça ou, com fogo > 0, explosão. Some sozinha"""
        o = self._bm(f'fumaca_{semente}', lambda bm, b: bm.ops.create_cube(b, size=2), None, {}); m = bpy.data.materials.new('fumaca'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF']); v = N.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = cor(tinta); v.inputs['Anisotropy'].default_value = .25
        def no(tipo, op=None, *e):
            x = N.new(tipo)
            if op: x.operation = op
            for i, s in enumerate(e): L.new(s, x.inputs[i]) if isinstance(s, bpy.types.NodeSocket) else setattr(x.inputs[i], 'default_value', s)
            return x
        tc = N.new('ShaderNodeTexCoord'); n = no('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 3; n.inputs['Roughness'].default_value = .62; L.new(no('ShaderNodeVectorMath', 'ADD', tc.outputs['Object'], (semente * 7.3, semente * 3.1, 0)).outputs[0], n.inputs['Vector']); self.anima(n.inputs['W'], 'default_value', lambda t: (t - inicio) * .9 + semente)
        r = no('ShaderNodeVectorMath', 'LENGTH', tc.outputs['Object']); borda = no('ShaderNodeMath', 'SUBTRACT', n.outputs[0], no('ShaderNodeMath', 'MULTIPLY', r.outputs['Value'], .98).outputs[0]); forma = no('ShaderNodeMapRange', None, borda.outputs[0], -.02, .3, 0., 1.); k = no('ShaderNodeMath', 'MULTIPLY', forma.outputs[0], 0.); L.new(k.outputs[0], v.inputs['Density']); u = lambda t: lim((t - inicio) / dura)
        self.anima(k.inputs[1], 'default_value', lambda t: 0. if t < inicio or t > inicio + dura else denso / tam * min(1, u(t) * 12) * (1 - u(t)) ** 1.6)
        if fogo: q = no('ShaderNodeMath', 'MULTIPLY', no('ShaderNodeMath', 'POWER', forma.outputs[0], 3.).outputs[0], 0.); v.inputs['Emission Color'].default_value = (1, .28, .05, 1); L.new(q.outputs[0], v.inputs['Emission Strength']); self.anima(q.inputs[1], 'default_value', lambda t: 0. if t < inicio else fogo * 40 / tam * max(0, 1 - u(t) * 2.6) ** 2)
        L.new(v.outputs[0], N['Material Output'].inputs['Volume']); o.data.materials.append(m)
        def anda(t):
            e = tam * mix(.25, 1., sai(u(t))); o.location = Vector(pos) + Vector((0, 0, sobe * tam * sai(u(t)))); o.scale = (e, e, e * achata); o.hide_render = not inicio <= t < inicio + dura
        self.anexos.append(anda); return o
    def faiscas(self, pos, inicio, n=60, forca=5., dura=.8, tinta='#ffae4a', brilho=60, raio=.008, dire=(0, 0, 1), abre=.9, chao=None, semente=1):
        """fagulhas que voam e caem; o borrão de movimento vira o risco de luz"""
        s = acaso(semente); m = self.mat('branco', cor=tinta, brilho=brilho, varia=0); d = Vector(dire).normalized(); L = []; malha = None
        for i in range(n):
            o = self.esfera(f'faisca_{semente}_{i}', raio, m) if malha is None else bpy.data.objects.new(f'faisca_{semente}_{i}', malha)
            if malha is None: malha = o.data
            else: self.cena.collection.objects.link(o)
            L.append((o, (d + Vector([s.gauss(0, abre) for _ in range(3)])).normalized() * forca * s.uniform(.35, 1), dura * s.uniform(.4, 1)))
        for o, v, vida in L:
            def anda(ts, v=np.array(v), vida=vida):
                x = ts - inicio; q = np.clip(x, 0, vida)[:, None]; p = np.array(pos) + v * q; p[:, 2] -= 4.9 * q[:, 0] ** 2
                if chao is not None: b = p[:, 2] < chao; p[b, 2] = chao + (chao - p[b, 2]) * .3
                return p, None, 1 - .8 * q / vida, (x < 0) | (x >= vida)
            self.em_lote(o, anda)
        return [x[0] for x in L]
    def em_lote(self, o, f):
        """para centenas de peças (fagulhas, cacos): f(ts) recebe todos os instantes de uma vez e devolve (posições, giros ou None, escalas ou None, escondido). Muito mais rápido que atualiza. A peça só segue f"""
        self.lotes[o] = f; o.hide_render = True
    def anima(self, alvo, caminho, f, indice=-1):
        """anima qualquer valor do Blender: F.anima(luz.data, 'energy', lambda t: 100 * passo(t, 1, 2))"""
        self.animados.append((alvo, caminho, f, indice))

    # ---------- textos e sons (montados depois, fora do 3D) ----------
    def rotulo(self, titulo, sub, ponto, a, z, lado=1, y=None):
        """nome com linha até a peça. ponto = (x, y, z), objeto ou função de t. lado 1 = direita, -1 = esquerda. y = altura na tela, de 0 (topo) a 1"""
        self.textos.append(dict(tipo='rotulo', titulo=titulo, sub=sub, ponto=ponto, a=a, z=z, lado=lado, y=y))
    def numero(self, texto, sub, a, z): self.textos.append(dict(tipo='numero', titulo=texto, sub=sub, a=a, z=z))
    def som(self, nome, t, volume=.8): self.sons.append([nome, t, volume])

    # ---------- transforma atualiza(t) em animação ----------
    def fecha(self):
        if not self.planos: raise SystemExit('ERRO o filme não chamou F.monta_planos([...])')
        self._filhos = {}; [self._filhos.setdefault(o.parent, []).append(o) for o in self.cena.objects if o.parent]; bpy.context.view_layer.update(); fps, D = self.fps, self.T.duracao; total = round(D * fps); C = self.cena; C.frame_start, C.frame_end = 0, total - 1; C.render.fps = fps; faixas = []
        for i in range(total):
            n = self.plano(i / fps)[0]
            if not faixas or faixas[-1][0] != n: faixas.append([n, i, i + 1])
            else: faixas[-1][2] = i + 1
        # cada plano ganha uma chave extra logo depois do último quadro: sem ela o borrão misturaria dois planos no corte
        inst = [(q, q / fps, k) for k, (_, a, z) in enumerate(faixas) for q in range(a, z)] + [(z - .45, min((z - .45) / fps, self.planos[n].z - 1e-4), k) for k, (n, a, z) in enumerate(faixas)]; inst.sort()
        proprio = lambda o: o.animation_data and (o.animation_data.action or o.animation_data.drivers or o.animation_data.nla_tracks)
        objs = [o for o in C.objects if o is not self.cam and not proprio(o) and o not in self.lotes]; nativo = [o for o in C.objects if proprio(o)]
        campo = lambda o: 'rotation_quaternion' if o.rotation_mode == 'QUATERNION' else 'rotation_euler'
        base = {o: (o.location.copy(), getattr(o, campo(o)).copy(), o.scale.copy(), o.hide_render) for o in objs}; tr = {o: np.empty((len(inst), 11), np.float32) for o in objs}; cam = np.empty((len(inst), 11)); val = [np.empty(len(inst)) for _ in self.animados]; pts = [[] for _ in self.textos]; ant = None
        for j, (q, t, k) in enumerate(inst):
            for o, (l, r, e, h) in base.items(): o.location, o.scale, o.hide_render = l, e, h; setattr(o, campo(o), r)
            if nativo: C.frame_set(int(q))
            self.atualiza(t); [f(t) for f in self.anexos]
            for o, a in tr.items(): r = getattr(o, campo(o)); a[j] = (*o.location, *(r if len(r) == 4 else (*r, 0)), *o.scale, o.hide_render)
            for v, (_, _, f, _) in zip(val, self.animados): v[j] = f(t)
            pos, qt, lente, foco, fst, sh, fov, sobe = self._camera(t)
            if ant is not None and ant.dot(qt) < 0: qt.negate()
            ant = qt.copy(); cam[j] = (*pos, *qt, lente, foco, fst, sh)
            if q == int(q):
                for x, s in zip(self.textos, pts):
                    if x['tipo'] != 'rotulo' or not x['a'] <= t <= x['z']: continue
                    p = x['ponto']
                    if hasattr(p, 'matrix_world'): bpy.context.view_layer.update(); p = p.matrix_world.translation
                    elif callable(p): p = p(t)
                    v = qt.conjugated() @ (Vector(p) - pos); tg = math.tan(math.radians(fov) / 2); d = max(1e-3, -v.z); s.append((int(q), round(.5 + v.x / d / tg * self.H / self.W / 2, 5), round(.5 - (v.y / d / tg + sobe) / 2, 5)))
        ts = np.array([x[1] for x in inst])
        for o, f in self.lotes.items():
            p, g, e, h = f(ts); a = tr[o] = np.empty((len(inst), 11), np.float32); a[:, :3] = p; g0 = np.array(getattr(o, campo(o)))
            a[:, 3:7] = g if g is not None else g0 if len(g0) == 4 else [*g0, 0]; a[:, 7:10] = e if e is not None else np.array(o.scale); a[:, 10] = h
        self.tr, self.val, self.camt, self.inst, self.faixas = tr, val, cam, inst, faixas; quadros = np.array([x[0] for x in inst], np.float32)
        def curva(alvo, caminho, i, v, degrau=False):
            dono = alvo.id_data; cam_ = caminho if alvo == dono else alvo.path_from_id(caminho); ad = dono.animation_data or dono.animation_data_create()
            if not ad.action: ad.action = bpy.data.actions.new('filme')
            fc = ad.action.fcurve_ensure_for_datablock(dono, cam_, index=max(i, 0)); m = np.ones(len(v), bool); m[1:-1] = (v[1:-1] != v[:-2]) | (v[1:-1] != v[2:]); x = np.stack([quadros[m], v[m]], 1).astype(np.float32); fc.keyframe_points.add(len(x)); fc.keyframe_points.foreach_set('co', x.ravel()); fc.keyframe_points.foreach_set('interpolation', np.full(len(x), 0 if degrau else 1, np.int32)); fc.update()
        for o, a in tr.items():
            c = campo(o); nr = 4 if c == 'rotation_quaternion' else 3
            for nome, i0, n in (('location', 0, 3), (c, 3, nr), ('scale', 7, 3), ('hide_render', 10, 1)):
                for i in range(n):
                    v = a[:, i0 + i]
                    if v.max() - v.min() > 1e-7: curva(o, nome, i, v, nome == 'hide_render')
                    elif nome == 'hide_render': o.hide_render = bool(v[0])
                    else: getattr(o, nome)[i] = float(v[0])
        # céu animado por curva faz o Cycles refazer o céu em TODO quadro (0,3 s cada), mesmo com valor parado. Aqui o valor é posto à mão, só quando muda (ceu_em)
        w = C.world; no_ceu = lambda alvo: w and not self.cfg.get('blend') and alvo.id_data in (w, w.node_tree); self.ceus, self.ceu_posto = [], {}
        for v, (alvo, cam_, _, i) in zip(val, self.animados):
            if no_ceu(alvo): self.ceus.append((alvo, cam_, i, v))
            else: curva(alvo, cam_, i, v)
        d = self.cam.data; d.dof.use_dof = True
        for alvo, nome, i0, n in ((self.cam, 'location', 0, 3), (self.cam, 'rotation_quaternion', 3, 4), (d, 'lens', 7, 1), (d.dof, 'focus_distance', 8, 1), (d.dof, 'aperture_fstop', 9, 1), (d, 'shift_y', 10, 1)):
            for i in range(n): curva(alvo, nome, i, cam[:, i0 + i])
        fala = [{**{k: v for k, v in x.items() if k != 'ponto'}, 'pontos': s} for x, s in zip(self.textos, pts)]
        return dict(duracao=D, fps=fps, total=total, planos=[dict(i0=a, i1=z) for _, a, z in faixas], textos=fala, sons=self.sons)

    def ceu_em(self, q):
        """põe no céu os valores animados do quadro q"""
        if not getattr(self, 'ceus', None): return
        j = max(k for k, x in enumerate(self.inst) if x[0] <= q)
        for n, (alvo, cam_, i, v) in enumerate(self.ceus):
            x = float(v[j])
            if self.ceu_posto.get(n) == x: continue
            self.ceu_posto[n] = x
            if i < 0: setattr(alvo, cam_, x)
            else: getattr(alvo, cam_)[i] = x

    # ---------- impressão digital: plano que não mudou não é desenhado de novo ----------
    def digitais(self, extra):
        memo = {}
        def rna(x, fora=('name', 'name_full')):
            r = []
            for p in x.bl_rna.properties:
                if p.is_readonly or p.identifier in fora or p.identifier.startswith(('select', 'show_', 'ui_', 'location_')) or p.type in ('POINTER', 'COLLECTION'): continue
                try: v = getattr(x, p.identifier)
                except Exception: continue
                r.append((p.identifier, [round(float(q), 5) for q in np.ravel(v)] if getattr(p, 'is_array', False) and p.type == 'FLOAT' else round(v, 5) if isinstance(v, float) else str(v) if not isinstance(v, (int, bool, str)) else v))
            return r
        def arvore(nt):
            r = []
            for n in nt.nodes:
                r.append((n.bl_idname, n.name, rna(n, ('location', 'width', 'height', 'name', 'color', 'location_absolute', 'hide', 'label', 'parent')))); an = {id_ for id_ in ()}
                for s in n.inputs:
                    if hasattr(s, 'default_value') and not s.is_linked: v = s.default_value; r.append((s.identifier, str([round(q, 5) for q in v]) if hasattr(v, '__len__') and not isinstance(v, str) else str(round(v, 5) if isinstance(v, float) else v)))
                for s in n.outputs:
                    if n.bl_idname in ('ShaderNodeRGB', 'ShaderNodeValue'): r.append(str(s.default_value[:] if hasattr(s.default_value, '__len__') else s.default_value))
                if getattr(n, 'image', None): r.append((Path(n.image.filepath).name, tuple(n.image.size)))
                if getattr(n, 'color_ramp', None): r.append([(e.position, tuple(e.color)) for e in n.color_ramp.elements])
                if getattr(n, 'node_tree', None): r.append(dado(n.node_tree))
            return r + [(l.from_node.name, l.from_socket.identifier, l.to_node.name, l.to_socket.identifier) for l in nt.links]
        def dado(d):
            if d is None: return None
            ch = (type(d).__name__, d.name)
            if ch in memo: return memo[ch]
            h = hashlib.sha1(repr(rna(d)).encode())
            if isinstance(d, bpy.types.Mesh):
                for col, c, n, t in ((d.vertices, 'co', 3, np.float32), (d.loops, 'vertex_index', 1, np.int32), (d.polygons, 'loop_start', 1, np.int32), (d.polygons, 'material_index', 1, np.int32)): a = np.empty(len(col) * n, t); col.foreach_get(c, a); h.update(a.tobytes())
                if 'mistura' in d.attributes: a = np.empty(len(d.vertices), np.float32); d.attributes['mistura'].data.foreach_get('value', a); h.update(a.tobytes())
            if isinstance(d, bpy.types.Curve): h.update(repr([[tuple(p.co) for p in list(s.points) + list(s.bezier_points)] for s in d.splines]).encode())
            if isinstance(d, bpy.types.NodeTree): h.update(repr(arvore(d)).encode())
            elif getattr(d, 'node_tree', None): h.update(repr(arvore(d.node_tree)).encode())
            for m in getattr(d, 'materials', []) or []: h.update(repr(dado(m)).encode())
            memo[ch] = h.hexdigest(); return memo[ch]
        def acao(o):
            ad = getattr(o, 'animation_data', None); a = ad and ad.action
            return [(f.data_path, f.array_index, [tuple(p.co) for p in f.keyframe_points]) for l in a.layers for s in l.strips for b in s.channelbags for f in b.fcurves] if a else None
        fixo = {}
        for o in self.cena.objects:
            if o is self.cam: continue
            fixo[o] = repr((o.type, dado(o.data) if o.data else None, [dado(s.material) for s in o.material_slots], [(m.type, rna(m), m.object.name if getattr(m, 'object', None) else None, dado(m.node_group) if getattr(m, 'node_group', None) else None) for m in o.modifiers], o.parent.name if o.parent else None, [tuple(round(x, 5) for x in r) for r in o.matrix_parent_inverse], o.instance_type, None if o in self.tr else acao(o)))
        motor = VERSAO; mundo = repr((dado(self.cena.world), extra, motor, self.exposicao)); idx = np.array([x[2] for x in self.inst]); r = []
        for k in range(len(self.faixas)):
            m = idx == k; h = hashlib.sha1(mundo.encode()); h.update(np.round(self.camt[m], 5).tobytes()); [h.update(np.round(v[m], 5).tobytes()) for v in self.val]
            for o in sorted(fixo, key=lambda o: o.name):
                a = self.tr.get(o)
                if a is not None and (a[m, 10] > .5).all() and o.instance_type == 'NONE': continue  # escondido no plano inteiro: não conta
                h.update(o.name.encode()); h.update(fixo[o].encode()); a is not None and h.update(np.round(a[m], 5).tobytes())
            r.append(h.hexdigest()[:16])
        return r
