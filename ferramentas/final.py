"""python ferramentas/final.py <video-com-som.mp4> <encerramento.mp4> <saida.mp4> [--mudo] [--rapida] : cola o encerramento padrão no fim, sem recodificar a imagem.
Com --rapida (compressão rápida do site) usa uma cópia do encerramento com os mesmos ajustes, feita uma vez e guardada em encerramento/trabalho."""
import sys, subprocess, tempfile
from pathlib import Path
a, b, o = map(Path, sys.argv[1:4]); mudo = ',volume=0' if '--mudo' in sys.argv else ''
def info(p, q, s='v:0'): return subprocess.run(['ffprobe', '-v', 'error', '-select_streams', s, '-show_data_hash', 'md5', '-show_entries', f'stream={q}', '-of', 'default=nw=1:nk=1', str(p)], capture_output=True, text=True, check=True).stdout.split()
for p in (a, b):
    if not p.exists(): sys.exit(f'não achei {p}')
if info(a, 'r_frame_rate') != info(b, 'r_frame_rate'): sys.exit(f'{a.name} e {b.name} têm fps diferentes')
larg, alt = info(a, 'width,height'); outro = [larg, alt] != info(b, 'width,height')   # encerramento feito em outro tamanho: é ajustado ao do vídeo
da, db = float(info(a, 'duration')[0]), float(info(b, 'duration')[0]); 
if '--rapida' in sys.argv and not outro:
    r = b.parent.parent / 'trabalho' / f'rapido-{b.name}'
    if not r.exists() or r.stat().st_mtime < b.stat().st_mtime:
        r.parent.mkdir(exist_ok=True); t = r.with_suffix('.tmp.mp4')  # os mesmos ajustes de render.mjs (CODEC); se mudar lá, mude aqui
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(b), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'copy', str(t)], check=True); t.replace(r)
    b = r
igual = not outro and info(a, 'extradata_hash') == info(b, 'extradata_hash')   # mesmo codificador e ajustes: dá para colar direto
with tempfile.TemporaryDirectory() as d:
    if not igual:
        print('aviso: encerramento codificado de outro jeito; recodificando para colar sem defeito'); l = ['-i', str(a), '-i', str(b), '-i', str(a), '-i', str(b)]; k = 2
        fv, mv, cv = f'[1:v]scale={larg}:{alt}:flags=lanczos,setsar=1[e];[0:v]setsar=1[p];[p][e]concat=n=2:v=1:a=0[v];', '[v]', ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
    else:
        t = Path(d) / 'l.txt'; t.write_text(''.join(f"file '{p.resolve().as_posix()}'\n" for p in (a, b)), 'utf8'); l = ['-f', 'concat', '-safe', '0', '-i', str(t), '-i', str(a), '-i', str(b)]; k = 1; fv, mv, cv = '', '0:v', ['-c:v', 'copy']
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *l, '-filter_complex', f'{fv}[{k}:a]apad,atrim=0:{da}[x];[{k+1}:a]apad,atrim=0:{db}[y];[x][y]concat=n=2:v=0:a=1{mudo}[s]', '-map', mv, '-map', '[s]', *cv, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', str(o)], check=True)
