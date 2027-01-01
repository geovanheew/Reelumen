"""Entrada do Blender no Colab: lê /content/rb/pedido.json, monta o filme e desenha. Quem chama é motores/blender/remoto.py; no PC, local.py, com outra pasta em REELUMEN_RB."""
import importlib.util, json, os, struct, subprocess, sys, time, traceback, zlib
from pathlib import Path
RB = Path(os.environ.get('REELUMEN_RB', '/content/rb')); PROJ = Path(os.environ.get('REELUMEN_PROJETO', RB / 'projeto')); NO_PC = 'REELUMEN_RB' in os.environ; sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import reelumen
KT, NT = map(int, os.environ.get('RB_PARTE', '0/1').split('/'))  # vários Blenders dividindo o mesmo filme: 0/3, 1/3, 2/3
P = json.loads((RB / 'pedido.json').read_text('utf8')); A = RB / ('andamento.json' if NT == 1 else f'andamento-{KT}.json'); E = dict(estado='montando', feitos=0, falta=0, prontos=[], avisos=reelumen.AVISOS); T0 = time.time()
def anota(**k): E.update(k, tempo=round(time.time() - T0, 1)); t = A.with_suffix('.tmp'); t.write_text(json.dumps(E)); troca(t, A)
def troca(a, b):  # no Windows, quem está lendo segura o arquivo por um instante
    for n in range(40):
        try: a.replace(b); return
        except PermissionError: time.sleep(.05)
QL = P.get('qualidade') or {}  # preset de qualidade (reelumen.py): amostras, limiar, fumaça e limpeza
def placa():
    if 'cycles' not in bpy.context.preferences.addons: bpy.ops.preferences.addon_enable(module='cycles')
    p = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = tipo; p.refresh_devices()
        except Exception: continue
        if any(d.type == tipo for d in p.devices):
            for d in p.devices: d.use = d.type == tipo
            return tipo
    return 'CPU'
def ajusta(F, tipo):
    S = F.cena; R, C = S.render, S.cycles; R.engine = 'CYCLES'; R.resolution_x, R.resolution_y, R.resolution_percentage = P['W'], P['H'], 100; R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGB'; R.image_settings.compression = 10; R.dither_intensity = 1; R.use_persistent_data = True
    C.device = 'CPU' if tipo == 'CPU' else 'GPU'; C.samples = P['amostras']; C.use_adaptive_sampling = True; C.adaptive_threshold = P.get('limiar', .015); C.adaptive_min_samples = max(8, P['amostras'] // 6); C.use_animated_seed = True; C.use_light_tree = False
    C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; C.denoising_prefilter = QL.get('limpeza', 'ACCURATE'); C.denoising_use_gpu = tipo != 'CPU'
    C.max_bounces, C.diffuse_bounces, C.glossy_bounces, C.transmission_bounces, C.volume_bounces, C.transparent_max_bounces = 8, 2, 3, 8, 0, 24; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 3; C.blur_glossy = .5; C.volume_step_rate, C.volume_max_steps = QL.get('volume', (4, 48))
    if hasattr(C, 'volume_biased'): C.volume_biased = True  # fumaça com passo fixo: muito mais rápida
    R.use_motion_blur = P.get('borrao', True); R.motion_blur_shutter = .5; R.motion_blur_position = 'START'
    if P.get('motor') == 'eevee': eevee(S, R)
    if not P.get('foco', True): F.cam.data.dof.use_dof = False
    V = S.view_settings; S.display_settings.display_device = 'sRGB'; V.view_transform = 'AgX'; V.look = 'AgX - Medium High Contrast'; V.exposure = F.exposicao
def eevee(S, R):
    """sem ray tracing de verdade: luz e reflexos aproximados. Rápido em cena simples; com milhares de plantas, cada amostra custa caro"""
    R.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in {i.identifier for i in R.bl_rna.properties['engine'].enum_items} or e == 'BLENDER_EEVEE_NEXT'); E = S.eevee; E.taa_render_samples = P['amostras']
    for k, v in (('use_raytracing', True), ('use_shadows', True), ('use_volumetric_shadows', True)):
        if hasattr(E, k): setattr(E, k, v)
def compara(a, c, d):
    """pergunta ao pulo.py, que tem o OpenCV, se o quadro c dá para recriar a partir de a e d"""
    global _ajuda
    if _ajuda is None: _ajuda = subprocess.Popen(['python3', str(Path(__file__).resolve().parent / 'pulo.py')], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, env={k: v for k, v in os.environ.items() if not k.startswith(('PYTHON', 'LD_'))})
    _ajuda.stdin.write(f'{a}|{c}|{d}\n'); _ajuda.stdin.flush(); return float(_ajuda.stdout.readline())
_ajuda = None
def pega(f):
    """os Blenders tiram os blocos da mesma fila: quem acaba antes pega o próximo"""
    try: (RB / 'pega').mkdir(exist_ok=True); open(RB / 'pega' / f['digital'], 'x').close(); return True
    except FileExistsError: return False
def bloco(F, f, pula, dobra, auto):
    """desenha um bloco. Com auto, primeiro um quadro sim, um não; do resto, só o que não dá para criar seguindo o movimento"""
    d = RB / 'quadros' / f['digital']; d.mkdir(parents=True, exist_ok=True); i0, i1 = f['i0'], f['i1']; q = lambda i, m='': d / f'{m}{i - i0:05d}.png'
    def um(i, m=''):
        if not q(i, m).exists(): desenha(F, i + .5 if m else i, d / 'agora.png'); (d / 'agora.png').rename(q(i, m))
        anota(feitos=E['feitos'] + 1)
    fica = [i for i in range(i0, i1) if i not in pula]; auto = auto and i1 - i0 >= 5
    ja = {i for i in fica if not auto or (i - i0) % 2 == 0 or i == i1 - 1 or {i - 1, i, i + 1} & dobra}
    for i in fica:
        if i in ja: um(i)
        if i in dobra: um(i, 'm')
    if not auto: return
    err = {}; fora = []
    def dif(c):
        if c not in err: err[c] = compara(q(c - 2), q(c), q(c + 2)) if {c - 2, c, c + 2} <= ja else None
        return err[c]
    for i in fica:
        if i in ja: continue
        v = [x for x in (dif(i - 1), dif(i + 1)) if x is not None]
        if v and max(v) <= P['pulo']: fora.append(i); anota(falta=E['falta'] - 1)
        else: um(i)
    (d / 'pula.tmp').write_text(json.dumps(fora)); troca(d / 'pula.tmp', d / 'pula.json')
def filme():
    if NO_PC: bpy.ops.wm.read_factory_settings(use_empty=True)
    s = importlib.util.spec_from_file_location('filme', PROJ / 'filme.py'); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); F = reelumen.Filme(PROJ, P); m.criar(F); return F
def desenha(F, i, arq):
    # F.amostras_em = [(segundo inicial, final, amostras)]: menos amostras onde a imagem é macia (fumaça), que é a parte mais lenta
    n = next((n for a, b, n in getattr(F, 'amostras_em', []) if a * P['fps'] <= i < b * P['fps']), P['amostras']); n = max(4, round(n * QL.get('fator', 1))); F.cena.cycles.samples = n; F.cena.cycles.adaptive_min_samples = min(n, max(6, n // 3) if QL else max(8, n // 6)); F.cena.eevee.taa_render_samples = max(16, n)
    # F.pula = [(segundo inicial, final)]: trecho que outra imagem cobre inteiro na montagem. Sai preto, sem gastar placa
    if any(a * P['fps'] <= i < b * P['fps'] for a, b in getattr(F, 'pula', [])):
        w, h = P['W'], P['H']; bloco = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); Path(arq).write_bytes(b'\x89PNG\r\n\x1a\n' + bloco(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + bloco(b'IDAT', zlib.compress(bytes((w * 3 + 1) * h), 1)) + bloco(b'IEND', b'')); return
    F.ceu_em(i); F.cena.frame_set(int(i), subframe=i - int(i)); F.cena.render.filepath = str(arq); bpy.ops.render.render(write_still=True)
try:
    anota(); F = filme(); reelumen.avisa(f'cena montada em {time.time() - T0:.0f} s, {len(F.cena.objects)} objetos'); anota(); M = F.fecha(); tipo = placa(); ajusta(F, tipo); reelumen.avisa(f'animação pronta em {time.time() - T0:.0f} s, desenhando com {tipo}')
    if P.get('blend'): bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(RB / 'saida' / 'filme.blend'), compress=True)
    (RB / 'saida').mkdir(exist_ok=True)
    if P['modo'] == 'quadros':
        ts = P['ts'] or [round((f['i0'] + (f['i1'] - f['i0']) * .55) / M['fps'], 3) for f in M['planos']]; M['fotos'] = []
        anota(estado='desenhando', falta=len(ts), placa=tipo)
        (RB / 'saida' / 'meta.json').write_text(json.dumps(M))
        for t in ts: i = min(M['total'] - 1, round(t * M['fps'])); n = f'f_{i:05d}.png'; desenha(F, i, RB / 'saida' / n); E['prontos'].append(n); anota(feitos=E['feitos'] + 1)
    else:
        dg = F.digitais([P[k] for k in ('W', 'H', 'amostras')] + [P.get(k) for k in ('limiar', 'borrao', 'foco')] + [str([getattr(F, k, '') for k in ('amostras_em', 'pula', 'salta', 'dobra', 'marca')] + [QL.get('digital', True) if QL else None, P.get('dobro')] + [P['motor']] * (P.get('motor') == 'eevee'))]); tem = set(P['prontos'])
        # F.salta: movimento lento, desenha um quadro sim, um não. F.dobra: ação rápida, desenha também o quadro do meio. O que falta é criado em fecha.py
        em = lambda i, nome: any(a * P['fps'] <= i < b * P['fps'] for a, b in getattr(F, nome, [])); M['salta'] = [i for f in M['planos'] for i in range(f['i0'] + 1, f['i1'] - 1, 2) if em(i, 'salta') and QL.get('salta', True)]; M['dobra'] = [i for i in range(M['total']) if em(i, 'dobra')] if P.get('dobro') else []
        # blocos curtos: cada um desce assim que fica pronto, e uma queda da máquina perde no máximo um deles
        auto = P.get('pulo'); nome = lambda d, n: f'{d}-{n:02d}' if not auto or f'{d}-{n:02d}' in tem else f'{d}p-{n:02d}'  # bloco desenhado inteiro antes serve; o contrário, não
        M['planos'] = [dict(i0=i, i1=min(i + 40, f['i1']), digital=nome(d, (i - f['i0']) // 40)) for f, d in zip(M['planos'], dg) for i in range(f['i0'], f['i1'], 40)]
        s = RB / 'saida' / 'meta.json'; v = RB / 'nomes.json'  # em paralelo, os nomes dos blocos vêm sempre do primeiro Blender
        if KT == 0: s.write_text(json.dumps(M)); v.with_suffix('.tmp').write_text(json.dumps(M['planos'])); troca(v.with_suffix('.tmp'), v)
        else:
            while not v.exists(): time.sleep(.5)
            M['planos'] = json.loads(v.read_text())
        fila = [f for f in M['planos'] if f['digital'] not in tem]; pula, dobra = set(M['salta']), set(M['dobra']); total = sum((i not in pula) + (i in dobra) for f in fila for i in range(f['i0'], f['i1']))
        anota(estado='desenhando', falta=total if KT == 0 else 0, placa=tipo, planos=len(M['planos']), iguais=len(M['planos']) - len(fila))  # o primeiro Blender conta o total; os outros só descontam o que pulam
        for f in fila:
            if NT == 1 or pega(f): bloco(F, f, pula, dobra, auto)
    anota(estado='pronto')
except BaseException as e:
    traceback.print_exc(); anota(estado='erro', erro=(str(e) if isinstance(e, SystemExit) else '\n'.join(traceback.format_exc().splitlines()[-7:]))[:1500])
