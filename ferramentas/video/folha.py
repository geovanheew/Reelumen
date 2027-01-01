"""python ferramentas/video/folha.py <pasta de fotos | video.mp4> <saida.jpg> [colunas] [largura] : uma imagem só com todos os quadros, para revisar de uma olhada."""
import sys, subprocess, tempfile, shutil
from pathlib import Path
from PIL import Image, ImageDraw
src, out = Path(sys.argv[1]), Path(sys.argv[2]); col = int(sys.argv[3]) if len(sys.argv) > 3 else 6; w = int(sys.argv[4]) if len(sys.argv) > 4 else 300; tmp = None
if src.is_file():
    tmp = Path(tempfile.mkdtemp()); subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-vf', f'fps=1/2,scale={w}:-2', str(tmp / 'q_%03d.jpg')], check=True); fs = sorted(tmp.glob('*.jpg'))
else: fs = sorted(src.glob('q_*.jpg'))
if not fs: sys.exit(f'nenhuma foto em {src}')
ims = []
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB'); im = im.resize((w, im.height * w // im.width), Image.LANCZOS); ImageDraw.Draw(im).text((6, 6), f'{i * 2 + 1}s' if tmp else f.stem[2:].lstrip('0'), fill='yellow'); ims.append(im)
h = ims[0].height; o = Image.new('RGB', (w * col, h * -(-len(ims) // col)))
for i, im in enumerate(ims): o.paste(im, (i % col * w, i // col * h))
o.save(out, quality=88); print(out)
if tmp: shutil.rmtree(tmp)
