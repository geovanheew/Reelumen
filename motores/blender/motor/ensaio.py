"""Ensaio no PC, sem Colab: monta o filme, acha erros e desenha fotos pequenas para ver o enquadramento.
python ensaio.py <projeto> <pasta de saída> [instantes separados por vírgula]"""
import importlib.util, json, os, sys, time
from pathlib import Path
A = Path(__file__).resolve().parent; os.environ.setdefault('REELUMEN_ACERVO', str(A.parent / 'acervo')); sys.path.insert(0, str(A)); t0 = time.time()
import bpy
import reelumen, logging; logging.disable(logging.INFO)
P = Path(sys.argv[1]); S = Path(sys.argv[2]); S.mkdir(parents=True, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); print(f'{time.time() - t0:.0f} s Blender aberto', flush=True)
s = importlib.util.spec_from_file_location('filme', P / 'filme.py'); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); F = reelumen.Filme(P, dict(W=270, H=480, fps=30)); m.criar(F); print(f'{time.time() - t0:.0f} s cena montada, {len(F.cena.objects)} objetos', flush=True)

M = F.fecha(); print(f'{time.time() - t0:.0f} s animação', flush=True); d = F.digitais([1]); print(f'{time.time() - t0:.0f} s digitais', d, flush=True); (S / 'meta.json').write_text(json.dumps(M))
C = F.cena; R = C.render; Y = C.cycles; R.engine = 'CYCLES'; Y.device = 'CPU'; Y.samples = 12; Y.use_denoising = True; Y.max_bounces = 5; R.resolution_x, R.resolution_y, R.resolution_percentage = 270, 480, 100; R.use_persistent_data = True
R.image_settings.file_format = 'JPEG'; R.image_settings.quality = 90; V = C.view_settings; V.view_transform = 'AgX'; V.look = 'AgX - Medium High Contrast'; V.exposure = F.exposicao
ts = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] else [(f['i0'] + (f['i1'] - f['i0']) * .55) / 30 for f in M['planos']]
for t in ts: t1 = time.time(); C.frame_set(min(M['total'] - 1, round(t * 30))); R.filepath = str(S / f'q_{t:06.2f}.jpg'); bpy.ops.render.render(write_still=True); print(f'foto de {t:.2f} s em {time.time() - t1:.0f} s', flush=True)
