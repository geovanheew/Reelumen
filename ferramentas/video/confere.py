"""python ferramentas/video/confere.py <video.mp4> [--sem-voz] [--voz-db -3] : UMA passada pelo arquivo pronto. Reprova formato errado, trecho preto, congelado ou volume fora."""
import sys, subprocess, re, json
from pathlib import Path
v = Path(sys.argv[1]); j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(v)], capture_output=True, text=True, check=True).stdout); V = next(s for s in j['streams'] if s['codec_type'] == 'video'); A = next((s for s in j['streams'] if s['codec_type'] == 'audio'), None)
e = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(v), '-vf', 'scale=270:-2,blackdetect=d=0.3:pix_th=0.06,freezedetect=n=0.001:d=1', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8', errors='replace').stderr
ruim = []; d = float(j['format']['duration']); fps = eval(V['r_frame_rate']); I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]) if A else -99; pico = float(re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', e)[-1]) if A else 0
t = (V['width'], V['height'])
if t not in ((2160, 3840), (1080, 1920), (720, 1280), (540, 960)): ruim.append(f'tamanho {t}')
if (V['codec_name'], V['pix_fmt'], V.get('color_space'), 'ok' if fps in (30, 60) else fps) != ('h264', 'yuv420p', 'bt709', 'ok'): ruim.append(f"formato {V['codec_name']} {V['pix_fmt']} {V.get('color_space')} {fps} fps")
if abs(int(V['nb_frames']) - d * fps) > 3: ruim.append(f"{V['nb_frames']} quadros para {d:.2f} s")
if not A or A['sample_rate'] != '48000' or A['channels'] != 2: ruim.append('áudio não é 48 kHz estéreo')
menos = float(sys.argv[sys.argv.index('--voz-db') + 1]) if '--voz-db' in sys.argv else 0; sem_voz = '--sem-voz' in sys.argv  # sem narração o volume não tem alvo
if not sem_voz and not -17 + menos <= I <= -13: ruim.append(f'volume {I} LUFS (ideal entre -16 e -14)')
if pico > -.8: ruim.append(f'pico {pico} dBTP')
for a, b in re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', e): ruim.append(f'preto de {a} a {b} s')
for a in re.findall(r'freeze_start: ([\d.]+)', e): ruim.append(f'congelado a partir de {a} s')
if re.search(r'Error|Invalid|corrupt', e): ruim.append('erro ao decodificar')
print(f"{v.name}: {t[0]}x{t[1]}, {d:.1f} s, {fps:.0f} fps, {j['format']['size'] and int(j['format']['size']) / 1e6:.0f} MB, {I} LUFS, pico {pico} dBTP"); print('REPROVADO: ' + '; '.join(ruim) if ruim else 'APROVADO no teste técnico'); sys.exit(1 if ruim else 0)
