// Confere o que o computador precisa ter. Com --instalar, baixa as bibliotecas (npm e pip) e gera os mapas que faltam.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { navegador3d } from './navegador.mjs'; import { ativo, canal } from './canal.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), instala = process.argv.includes('--instalar'), tem = (...p) => fs.existsSync(path.join(raiz, ...p));
const saida = (prog, ...a) => { const r = spawnSync(prog, a, { cwd: raiz, encoding: 'utf8', windowsHide: true }); return r.status === 0 ? r.stdout.trim() || 'ok' : null; };
const vai = (prog, a) => { console.log(`\n> ${prog} ${a.join(' ')}`); return spawnSync(prog, a, { cwd: raiz, stdio: 'inherit', windowsHide: true }).status === 0; };
const npm = (...a) => (process.platform === 'win32' ? vai('cmd', ['/c', 'npm', ...a]) : vai('npm', a)), BIB = ['edge_tts', 'numpy', 'PIL', 'scipy'];
const libs = () => saida('python', '-c', `import importlib.util as u,sys; f=[m for m in ${JSON.stringify(BIB).replaceAll('"', "'")} if not u.find_spec(m)]; print(' '.join(f) or 'ok')`), mapas = () => ['semiarido', 'deserto', 'verde', 'neve'].filter((b) => !tem('mapas', b + '_cor.jpg'));
const python = saida('python', '--version');
if (instala) { if (!tem('node_modules', 'three')) npm('install'); if (!tem('ferramentas', 'sculta', 'node_modules', 'sculta-3d')) npm('install', '--prefix', 'ferramentas/sculta'); if (python && libs() !== 'ok') vai('python', ['-m', 'pip', 'install', '-r', 'requirements.txt']); if (python && libs() === 'ok') for (const b of mapas()) vai('python', ['mapas/relevo.py', b]); console.log(''); }
const L = libs(), M = mapas(), ff = saida('ffmpeg', '-version') && saida('ffprobe', '-version'), nav = navegador3d(), C = canal(raiz, ativo(raiz));
const itens = [ // [nome, está bom, o que fazer, é obrigatório]
  ['Node.js 22 ou mais novo', +process.versions.node.split('.')[0] >= 22, 'winget install OpenJS.NodeJS.LTS', 1], ['Python', python, 'winget install Python.Python.3.12', 1], ['ffmpeg', ff, 'winget install Gyan.FFmpeg', 1], ['Chrome, Edge ou Brave', nav, 'instale um deles ou defina CHROME_PATH', 1],
  ['Three.js', tem('node_modules', 'three'), 'npm install', 1], ['Bibliotecas do Python', L === 'ok', `python -m pip install -r requirements.txt${L && L !== 'ok' ? `   (faltam: ${L})` : ''}`, 1],
  ['Sculta, para modelar máquinas', tem('ferramentas', 'sculta', 'node_modules', 'sculta-3d'), 'npm install --prefix ferramentas/sculta', 0], ['Mapas ao ar livre', !M.length, `node reelumen.mjs mapas tudo   (faltam: ${M.join(', ')})`, 0], ['Canal configurado', C && !C.falta.length, 'node reelumen.mjs canal', 0]];
for (const [n, ok, f, obriga] of itens) console.log(`${ok ? '  ok    ' : obriga ? '  FALTA ' : '  depois'} ${n}${ok ? '' : `\n           ${f}`}`);
const mal = itens.some(([, ok, , o]) => o && !ok); console.log(mal ? '\nInstale o que está marcado como FALTA e rode de novo. Depois de usar o winget, abra outro terminal.' : '\nPronto para fazer vídeos.'); process.exit(mal ? 1 : 0);
